package com.cylinderkhata.app

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.annotation.RequiresApi
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.IOException

/**
 * A WebView can't save a file made on the page, and has no share sheet. The web
 * side posts a FILE bridge message (see frontend/src/utils/saveFile.ts) and this
 * saves it to Downloads or opens Android's share sheet.
 *
 * Needs no storage permission.
 */
class FileModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName() = "Files"

  /** Resolves true when saved, false when this Android can only share. */
  @ReactMethod
  fun save(name: String, mimeType: String, base64: String, promise: Promise) {
    try {
      // Before Android 10, Downloads needs a permission. Its share sheet does the job.
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        openShareSheet(name, mimeType, base64)
        promise.resolve(false)
      } else {
        saveToDownloads(name, mimeType, base64)
        promise.resolve(true)
      }
    } catch (error: Exception) {
      promise.reject("FILE_NOT_SAVED", error)
    }
  }

  @ReactMethod
  fun share(name: String, mimeType: String, base64: String, promise: Promise) {
    try {
      openShareSheet(name, mimeType, base64)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("FILE_NOT_SHARED", error)
    }
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun saveToDownloads(name: String, mimeType: String, base64: String) {
    val bytes = Base64.decode(base64, Base64.DEFAULT)
    val resolver = reactApplicationContext.contentResolver
    val details =
      ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, safeName(name))
        put(MediaStore.Downloads.MIME_TYPE, mimeType)
        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        // Hidden from other apps until it is complete.
        put(MediaStore.Downloads.IS_PENDING, 1)
      }
    val uri =
      resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, details) ?: throw IOException("No Downloads folder")
    try {
      (resolver.openOutputStream(uri) ?: throw IOException("Can't write the file")).use { it.write(bytes) }
      resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    } catch (error: Exception) {
      resolver.delete(uri, null, null)
      throw error
    }
  }

  private fun openShareSheet(name: String, mimeType: String, base64: String) {
    val activity = reactApplicationContext.currentActivity ?: throw ActivityNotFoundException()
    val uri = writeForSharing(name, base64)
    val send =
      Intent(Intent.ACTION_SEND).apply {
        type = mimeType
        putExtra(Intent.EXTRA_STREAM, uri)
        // The share sheet shows the file from this, and it passes on the right to read it.
        clipData = ClipData.newRawUri(name, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
    activity.startActivity(Intent.createChooser(send, null))
  }

  // The other app reads the file later, so it can't be deleted at once.
  private fun writeForSharing(name: String, base64: String): Uri {
    val folder = File(reactApplicationContext.cacheDir, "shared").apply { mkdirs() }
    val anHourAgo = System.currentTimeMillis() - 60 * 60 * 1000
    folder.listFiles()?.filter { it.lastModified() < anHourAgo }?.forEach { it.delete() }

    val file = File(folder, safeName(name))
    file.writeBytes(Base64.decode(base64, Base64.DEFAULT))
    return FileProvider.getUriForFile(reactApplicationContext, "${reactApplicationContext.packageName}.shared", file)
  }

  // The name comes from the page, so it must not be able to point to another folder.
  private fun safeName(name: String): String =
    name.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").trimStart('.').takeLast(100).ifBlank { "file" }
}
