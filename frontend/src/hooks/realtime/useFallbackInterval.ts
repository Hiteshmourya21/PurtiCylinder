import { useSyncExternalStore } from "react";
import { liveStatus } from "@/utils/realtime/liveStatus";

/**
 * A `refetchInterval` for data that a live event refreshes anyway: it asks
 * again and again only while the live connection is down. Not for data that
 * changes without a notification to this person, such as agents' positions.
 */
export function useFallbackInterval(ms: number): number | false {
  const isLive = useSyncExternalStore(liveStatus.subscribe, liveStatus.get, () => false);
  return isLive ? false : ms;
}
