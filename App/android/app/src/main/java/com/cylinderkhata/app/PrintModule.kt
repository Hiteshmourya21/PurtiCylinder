package com.cylinderkhata.app

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

/**
 * Android WebView has no window.print() UI and blocks window.open() popups,
 * so the web app's print buttons do nothing inside the shell. Instead the web
 * side posts a PRINT_HTML bridge message (see frontend/src/utils/printReport.ts)
 * and this renders that HTML in an offscreen WebView and hands it to Android's
 * system print dialog, which also offers "Save as PDF".
 *
 * Legacy native module (same as AppConfigModule) — works on the New
 * Architecture through the interop layer, no codegen needed.
 */
class PrintModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName() = "Print"

  // The offscreen WebView must stay strongly referenced until printing has
  // started, or it can be garbage-collected mid-load.
  private var printWebView: WebView? = null

  @ReactMethod
  fun printHtml(html: String, title: String, baseUrl: String) {
    val activity = reactApplicationContext.currentActivity ?: return
    UiThreadUtil.runOnUiThread {
      val webView = WebView(activity)
      webView.settings.javaScriptEnabled = false
      webView.webViewClient =
        object : WebViewClient() {
          override fun onPageFinished(view: WebView, url: String?) {
            val printManager = activity.getSystemService(Context.PRINT_SERVICE) as PrintManager
            val jobName = title.ifBlank { "CylinderKhata" }
            printManager.print(
              jobName,
              view.createPrintDocumentAdapter(jobName),
              PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build(),
            )
            printWebView = null
          }
        }
      webView.loadDataWithBaseURL(baseUrl, html, "text/html", "UTF-8", null)
      printWebView = webView
    }
  }
}
