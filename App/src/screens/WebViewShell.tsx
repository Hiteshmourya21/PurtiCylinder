import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import {
  WebView,
  type WebViewNavigation,
  type WebViewMessageEvent,
} from 'react-native-webview';
import { WEB_BASE_URL } from '../config/appConfig';
import { handleBridgeMessage } from '../bridge/nativeBridge';
import { registerPush } from '../push/registerPush';
import BootSplash from 'react-native-bootsplash';

// The entire app, business-logic-wise, is this one screen: a full-bleed
// WebView pointed at the existing Next.js web app. Everything else in this
// project exists only to support this — see App/app.md for the full
// rationale (100% of business UI/logic stays in the web app, unchanged).
export function WebViewShell() {
  // `WebView`'s own types declare `class WebView<P = undefined>` — its
  // package.json `typings` field points at the root index.d.ts, and JSX
  // falls back to that `undefined` default whenever no generic is given
  // explicitly, which collapses `WebViewProps & undefined` to `never`.
  // Instantiating with `object` here and below sidesteps that upstream
  // typing quirk without touching runtime behavior.
  const webViewRef = useRef<WebView<object>>(null);
  const canGoBackRef = useRef(false);
  const [isLoading, setIsLoading] = useState(true);

  const handleNavigationStateChange = useCallback(
    (navState: WebViewNavigation) => {
      canGoBackRef.current = navState.canGoBack;
    },
    [],
  );

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    handleBridgeMessage(event.nativeEvent.data);
  }, []);

  // Hardware back button: let the WebView navigate back through its own
  // history first; only fall through to the OS default (exit the app) once
  // there's nowhere left for the web app to go. This is the app's only
  // screen and stays mounted for its whole lifetime, so a plain mount/
  // unmount effect is all that's needed — no navigator/focus concept exists
  // here to hook into.
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (canGoBackRef.current) {
          webViewRef.current?.goBack();
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, []);

  // The FCM token can only reach the backend through the WebView (it owns
  // the authenticated API calls) — this just relays it over the same
  // postMessage bridge AUTH_STATE/LOGGED_OUT already use, one level in the
  // other direction. See App/app.md's push section.
  useEffect(() => {
    return registerPush(message => webViewRef.current?.postMessage(message));
  }, []);

  return (
    <View style={styles.container}>
      <WebView<object>
        ref={webViewRef}
        source={{ uri: WEB_BASE_URL }}
        style={styles.webview}
        onNavigationStateChange={handleNavigationStateChange}
        onMessage={handleMessage}
        onLoadEnd={() => {
          BootSplash.hide({ fade: true });
          setIsLoading(false);
        }}
        // The web app's own login/session/token-refresh logic runs entirely
        // inside this WebView, unchanged from a real browser tab — see
        // superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md.
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
      />
      {isLoading && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
});
