import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import type { LoadFailure } from './usePageLoad';

// Both languages at once: the chosen language is kept by the web app, which is
// exactly what could not be opened here.
const TEXTS: Record<LoadFailure, { title: string; body: string }[]> = {
  offline: [
    {
      title: 'No internet connection',
      body: 'Check your mobile data or Wi-Fi, then try again.',
    },
    {
      title: 'इंटरनेट कनेक्शन नहीं है',
      body: 'मोबाइल डेटा या वाई-फ़ाई देखें, फिर दोबारा कोशिश करें।',
    },
  ],
  server: [
    {
      title: 'CylinderKhata is not answering',
      body: 'Your data is safe. Wait a minute, then try again.',
    },
    {
      title: 'CylinderKhata से जवाब नहीं मिल रहा',
      body: 'आपका डेटा सुरक्षित है। एक मिनट रुकें, फिर दोबारा कोशिश करें।',
    },
  ],
};

export function ConnectionScreen({
  failure,
  retrying,
  onRetry,
}: {
  failure: LoadFailure;
  retrying: boolean;
  onRetry: () => void;
}) {
  const isDark = useColorScheme() === 'dark';
  const color = isDark ? '#f1f2f4' : '#111318';

  return (
    <View
      style={[styles.screen, isDark ? styles.dark : styles.light]}
      accessibilityLiveRegion="polite"
    >
      <Image
        source={require('../../logo.png')}
        style={styles.logo}
        accessibilityIgnoresInvertColors
      />
      {TEXTS[failure].map(({ title, body }) => (
        <View key={title} style={styles.text}>
          <Text style={[styles.title, { color }]} accessibilityRole="header">
            {title}
          </Text>
          <Text style={[styles.body, { color }]}>{body}</Text>
        </View>
      ))}
      <Pressable
        onPress={onRetry}
        disabled={retrying}
        accessibilityRole="button"
        accessibilityState={{ disabled: retrying, busy: retrying }}
        accessibilityLabel="Try again, दोबारा कोशिश करें"
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        {retrying ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonText}>Try again · दोबारा कोशिश करें</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 24,
  },
  light: { backgroundColor: '#f7f7f8' },
  dark: { backgroundColor: '#0c0e12' },
  logo: { width: 72, height: 72, borderRadius: 16 },
  text: { gap: 6, maxWidth: 320 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: {
    minHeight: 48,
    minWidth: 240,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#c8460c',
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
