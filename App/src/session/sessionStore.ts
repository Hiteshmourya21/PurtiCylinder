import AsyncStorage from '@react-native-async-storage/async-storage';

// A lightweight marker of "who's logged in" — NOT the actual auth tokens,
// which stay exactly where they've always been: the WebView's own
// localStorage (see superpower/2026-09-14-2200-rn-shell-and-realtime-
// architecture.md §C for why that's the source of truth, not this). This
// exists purely so native code can make UX decisions (splash routing,
// later: push-topic subscription) without waiting on the WebView to boot —
// it's a role name and two ids, not a secret, so plain AsyncStorage (the
// stable, long-established choice) is a better fit here than pulling in a
// dedicated encrypted-storage library for data that isn't sensitive.
export interface SessionMarker {
  userId: string;
  role: string;
  agencyId: string | null;
}

const KEY = 'cylinderkhata.session';

export async function saveSessionMarker(marker: SessionMarker): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(marker));
}

export async function readSessionMarker(): Promise<SessionMarker | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionMarker;
  } catch {
    return null;
  }
}

export async function clearSessionMarker(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
