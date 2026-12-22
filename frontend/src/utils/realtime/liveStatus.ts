// Is the live connection up? One socket for each open page (see
// useRealtimeInvalidation), so one value is enough.
let isLive = false;
const listeners = new Set<() => void>();

export const liveStatus = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => isLive,
  set(next: boolean) {
    if (isLive === next) return;
    isLive = next;
    listeners.forEach((listener) => listener());
  },
};
