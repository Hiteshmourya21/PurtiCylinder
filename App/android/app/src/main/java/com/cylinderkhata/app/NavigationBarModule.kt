package com.cylinderkhata.app

import androidx.core.view.WindowCompat
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

/** Dark or light buttons in Android's bottom bar. React Native's StatusBar only covers the top one. */
class NavigationBarModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName() = "NavigationBar"

  @ReactMethod
  fun setDarkButtons(dark: Boolean) {
    val window = reactApplicationContext.currentActivity?.window ?: return
    UiThreadUtil.runOnUiThread {
      WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = dark
    }
  }
}
