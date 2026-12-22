import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

/** Colours of the page: its first line, its last line, and its background. */
export interface Look {
  top: string;
  bottom: string;
  page: string;
}

const KEY = 'ck.look';
const HEX = /^#[0-9a-f]{6}$/i;

const isLook = (value: any): value is Look =>
  [value?.top, value?.bottom, value?.page].every(
    color => typeof color === 'string' && HEX.test(color),
  );

// Same as the start screen (values/colors.xml and values-night/colors.xml).
const startLook = (): Look => {
  const color = Appearance.getColorScheme() === 'dark' ? '#0c0e12' : '#ffffff';
  return { top: color, bottom: color, page: color };
};

let look = startLook();
const listeners = new Set<() => void>();

function show(next: Look) {
  look = next;
  listeners.forEach(listener => listener());
}

/** The colours of the last visit, so the app opens in them. */
export async function loadLook(): Promise<void> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
    if (isLook(saved)) show(saved);
  } catch {
    // Unreadable: keep the colours of the start screen.
  }
}

export function saveLook({ top, bottom, page }: Look): void {
  const next = { top, bottom, page };
  if (!isLook(next)) return;
  show(next);
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useLook = () => useSyncExternalStore(subscribe, () => look);

/** True when white text reads best on it. */
export function isDark(color: string): boolean {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 140;
}
