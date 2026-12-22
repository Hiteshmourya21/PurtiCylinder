import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, StyleSheet, View } from 'react-native';
import {
  WebView,
  type WebViewNavigation,
  type WebViewMessageEvent,
} from 'react-native-webview';
import { APP_USER_AGENT, WEB_BASE_URL } from '../config/appConfig';
import { isOwnPage, openExternal, trustHost } from '../links/externalLinks';
import { handleBridgeMessage } from '../bridge/nativeBridge';
import { registerPush } from '../push/registerPush';
import { loadLook, useLook } from '../session/lookStore';
import { readLastUserType, readTokens, type Portal } from '../session/tokenStore';
import type { WebViewOpenWindowEvent } from 'react-native-webview/lib/WebViewTypes';
import BootSplash from 'react-native-bootsplash';
import { ConnectionScreen } from './ConnectionScreen';
import { usePageLoad } from './usePageLoad';

const ANY_LINK = ['*'];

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
  const { page: pageColor } = useLook();
  const background = { backgroundColor: pageColor };

  // Resolved once on mount from native AsyncStorage — which portal's
  // dashboard/login to open, and the localStorage-seeding script that
  // restores that portal's tokens before the page's own JS runs (so a
  // returning user never sees a login screen just because the WebView's own
  // storage was reset). null while resolving; startupUri stays null forever
  // if there's nothing to restore, which falls back to WEB_BASE_URL as-is.
  const [startupUri, setStartupUri] = useState<string | null>(null);
  const [seedScript, setSeedScript] = useState<string | null>(null);
  const [resolvedStartup, setResolvedStartup] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadLook();
      const lastUserType = await readLastUserType();
      if (!lastUserType) {
        if (!cancelled) setResolvedStartup(true);
        return;
      }
      const tokens = await readTokens(lastUserType);
      if (cancelled) return;
      if (tokens) {
        setStartupUri(`${WEB_BASE_URL}/${lastUserType}/${dashboardPathFor(lastUserType)}`);
        setSeedScript(buildSeedScript(lastUserType, tokens.accessToken, tokens.refreshToken));
      } else {
        setStartupUri(`${WEB_BASE_URL}/${lastUserType}/login`);
      }
      setResolvedStartup(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Native → web messages (FCM token, notification taps) can fire before
  // the WebView has finished loading and registered its own listener —
  // buffer them and flush once onLoadEnd confirms the page is ready, rather
  // than losing them silently.
  const pendingMessagesRef = useRef<string[]>([]);
  const isWebReadyRef = useRef(false);
  const sendToWeb = useCallback((message: string) => {
    if (isWebReadyRef.current) {
      webViewRef.current?.postMessage(message);
    } else {
      pendingMessagesRef.current.push(message);
    }
  }, []);

  const currentUrlRef = useRef('');
  const hasOpenedRef = useRef(false);
  const handleOpened = useCallback(() => {
    if (!hasOpenedRef.current) trustHost(currentUrlRef.current);
    hasOpenedRef.current = true;
    isWebReadyRef.current = true;
    pendingMessagesRef.current.forEach(message => webViewRef.current?.postMessage(message));
    pendingMessagesRef.current = [];
  }, []);

  // Android can end the WebView's process to free memory, which leaves an empty
  // page. A new key makes a new WebView.
  const [webViewKey, setWebViewKey] = useState(0);
  const handleRenderProcessGone = useCallback(() => {
    isWebReadyRef.current = false;
    canGoBackRef.current = false;
    setWebViewKey(key => key + 1);
  }, []);

  const reload = useCallback(() => {
    isWebReadyRef.current = false;
    webViewRef.current?.reload();
  }, []);
  const { isLoading, failure, retrying, retry, webViewProps } = usePageLoad({ reload, onOpened: handleOpened });

  const hasSomethingToShow = !isLoading;
  useEffect(() => {
    if (hasSomethingToShow) BootSplash.hide({ fade: true });
  }, [hasSomethingToShow]);

  const handleNavigationStateChange = useCallback(
    (navState: WebViewNavigation) => {
      canGoBackRef.current = navState.canGoBack;
      currentUrlRef.current = navState.url;
    },
    [],
  );

  // Our own pages stay here. Phone, UPI, WhatsApp, maps and other websites open
  // in their own app. Until the first page is there, every web address may be a
  // redirect of our own, so it stays too.
  const handleLink = useCallback(({ url }: { url: string }) => {
    if (isOwnPage(url) || (!hasOpenedRef.current && /^https?:/i.test(url))) return true;
    openExternal(url);
    return false;
  }, []);

  // Links that ask for a new tab. Without this, Android loads them in a window
  // that is never shown.
  const handleOpenWindow = useCallback((event: WebViewOpenWindowEvent) => {
    const url = event.nativeEvent.targetUrl;
    if (isOwnPage(url)) {
      webViewRef.current?.injectJavaScript(`window.location.assign(${JSON.stringify(url)});true;`);
    } else {
      openExternal(url);
    }
  }, []);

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

  // The FCM token / a tapped notification can only reach the backend/router
  // through the WebView (it owns the authenticated API calls and routing) —
  // this just relays them over the same postMessage bridge AUTH_STATE/
  // LOGGED_OUT already use, one level in the other direction. See
  // App/app.md's push section.
  useEffect(() => {
    return registerPush(sendToWeb);
  }, [sendToWeb]);

  // Lightweight lifecycle evidence for Managing Pro's app-active-time
  // tracking (NOT attendance itself, and NOT background GPS — just "was
  // the app in the foreground") — relayed over the same bridge, web app
  // owns all interpretation. See App/app.md and the 2026-09-18 attendance
  // redesign brief §8: "only provide lifecycle information."
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        sendToWeb(JSON.stringify({ type: 'APP_FOREGROUND', at: new Date().toISOString() }));
      } else if (nextState === 'background' || nextState === 'inactive') {
        sendToWeb(JSON.stringify({ type: 'APP_BACKGROUND', at: new Date().toISOString() }));
      }
    });
    return () => subscription.remove();
  }, [sendToWeb]);

  if (!resolvedStartup) {
    return (
      <View style={[styles.loadingOverlay, background]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={[styles.container, background]}>
      <WebView<object>
        key={webViewKey}
        ref={webViewRef}
        source={{ uri: startupUri ?? WEB_BASE_URL }}
        style={[styles.webview, background]}
        onNavigationStateChange={handleNavigationStateChange}
        onMessage={handleMessage}
        // Every kind of link goes through handleLink. By default the library asks
        // canOpenURL about the ones that aren't http, and drops most of them.
        originWhitelist={ANY_LINK}
        onShouldStartLoadWithRequest={handleLink}
        onOpenWindow={handleOpenWindow}
        {...webViewProps}
        onRenderProcessGone={handleRenderProcessGone}
        // The web app's own login/session/token-refresh logic runs entirely
        // inside this WebView, unchanged from a real browser tab — see
        // superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md.
        // seedScript (when set) restores the last-known session's tokens
        // into localStorage before any of the page's own JS runs.
        injectedJavaScriptBeforeContentLoaded={seedScript ?? undefined}
        applicationNameForUserAgent={APP_USER_AGENT}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        // Delivery agents opt into live-location sharing from inside the web
        // app (LocationSharingToggle), which calls navigator.geolocation —
        // this lets that call through at all (default false). The Android
        // WebView layer requests the ACCESS_FINE_LOCATION runtime permission
        // itself, automatically, the first time the page actually asks for a
        // location (react-native-webview's RNCWebChromeClient), so nothing
        // else is needed here — never prompts a user who doesn't touch that
        // toggle.
        geolocationEnabled
      />
      {isLoading && (
        <View style={[styles.loadingOverlay, background]} pointerEvents="none">
          <ActivityIndicator size="large" />
        </View>
      )}
      {failure && <ConnectionScreen failure={failure} retrying={retrying} onRetry={retry} />}
    </View>
  );
}

function dashboardPathFor(portal: Portal): string {
  // Matches each login form's own post-login router.push target exactly
  // (LoginForm.tsx / UserLoginForm.tsx / DeliveryLoginForm.tsx) — delivery
  // has no /delivery/dashboard route, its landing screen is the order queue.
  return portal === 'delivery' ? 'orders' : 'dashboard';
}

function buildSeedScript(portal: Portal, accessToken: string, refreshToken: string): string {
  // Key names must match frontend/src/utils/api/tokenStorage.ts's
  // createTokenStorage() exactly. injectedJavaScriptBeforeContentLoaded
  // must end with `true;` per react-native-webview's Android requirement.
  return `(function(){try{window.localStorage.setItem(${JSON.stringify(`pc_${portal}_access_token`)},${JSON.stringify(accessToken)});window.localStorage.setItem(${JSON.stringify(`pc_${portal}_refresh_token`)},${JSON.stringify(refreshToken)});}catch(e){}})();true;`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
