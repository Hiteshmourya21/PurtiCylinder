// The free server goes to sleep after 15 quiet minutes and needs up to a minute
// to start. Before the first request after a quiet time, this asks `/health`
// until it answers. Only then is the real request sent, so a slow start never
// ends in an error, and an order or a payment is never sent twice.

const QUIET_MS = 10 * 60_000;
const SHOW_AFTER_MS = 2_500;
/** A sleeping server keeps the connection open until it is ready. */
const GIVE_UP_MS = 90_000;
/** Failing at once means no internet, or a short 502 while it starts. */
const GIVE_UP_FAILING_MS = 20_000;
const RETRY_MS = 2_000;
const STORAGE_KEY = "ck-server-answered-at";

let waking: Promise<void> | null = null;
let isShown = false;
const listeners = new Set<() => void>();

function setShown(next: boolean) {
  if (isShown === next) return;
  isShown = next;
  listeners.forEach((listener) => listener());
}

/** For useSyncExternalStore: is somebody waiting for the server to start? */
export const wakingStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  isShown: () => isShown,
};

/** Any answer counts, an error too. Shared by all tabs and kept over a reload. */
export function markServerAnswered(): void {
  localStorage.setItem(STORAGE_KEY, String(Date.now()));
}

function mayBeAsleep(): boolean {
  const quiet = Date.now() - Number(localStorage.getItem(STORAGE_KEY));
  // Below zero: the phone's clock was moved back.
  return quiet > QUIET_MS || quiet < 0;
}

async function waitForAnswer(baseUrl: string): Promise<void> {
  const start = Date.now();
  while (navigator.onLine && Date.now() - start < GIVE_UP_FAILING_MS) {
    try {
      const response = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(GIVE_UP_MS) });
      if (response.ok) return markServerAnswered();
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") return;
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
  }
}

/** Never fails. If the server doesn't start, the request itself says what is wrong. */
export function ensureServerAwake(baseUrl: string): Promise<void> {
  if (typeof window === "undefined" || (!waking && !mayBeAsleep())) return Promise.resolve();
  if (!waking) {
    const timer = setTimeout(() => setShown(true), SHOW_AFTER_MS);
    waking = waitForAnswer(baseUrl).finally(() => {
      clearTimeout(timer);
      setShown(false);
      waking = null;
    });
  }
  return waking;
}
