/**
 * CylinderKhata — Android app shell.
 *
 * This is a thin native wrapper around the existing GasFlow Pro web app —
 * see App/app.md and superpower/2026-09-14-2200-rn-shell-and-realtime-
 * architecture.md for the full design. All business UI/logic lives in the
 * web app; this project owns only the WebView container, session-restore
 * glue, and (later) push notifications.
 *
 * @format
 */

import React, { useEffect } from 'react';
import { NativeModules, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebViewShell } from './src/screens/WebViewShell';
import { isDark, useLook } from './src/session/lookStore';

// Backed by NavigationBarModule.kt.
const NavigationBar = NativeModules.NavigationBar as { setDarkButtons: (dark: boolean) => void } | undefined;

function App() {
  // The strips behind Android's bars continue the page: its header above, its
  // bottom menu below.
  const { top, bottom } = useLook();
  useEffect(() => NavigationBar?.setDarkButtons(!isDark(bottom)), [bottom]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark(top) ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={[styles.container, { backgroundColor: top }]} edges={['top']}>
        <SafeAreaView style={[styles.container, { backgroundColor: bottom }]} edges={['bottom']}>
          <WebViewShell />
        </SafeAreaView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default App;
