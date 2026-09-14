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

import React from 'react';
import { StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebViewShell } from './src/screens/WebViewShell';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.container}>
          <WebViewShell />
        </View>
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
