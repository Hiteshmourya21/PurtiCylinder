package com.cylinderkhata.app

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule

/**
 * Exposes the current build flavor's config (see android/app/build.gradle's
 * `productFlavors`) to JS — a plain legacy native module rather than a full
 * TurboModule, since it's just a couple of static strings with no methods to
 * call. New Architecture still supports legacy modules like this one through
 * its interop layer, so this doesn't need codegen to keep working.
 */
class AppConfigModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName() = "AppConfig"

  override fun getConstants(): Map<String, Any> =
    mapOf(
      "webBaseUrl" to BuildConfig.WEB_BASE_URL,
      "environment" to BuildConfig.FLAVOR,
      "version" to BuildConfig.VERSION_NAME,
    )
}
