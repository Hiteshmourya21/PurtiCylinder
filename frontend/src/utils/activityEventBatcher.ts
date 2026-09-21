// A small module-level buffer for Managing Pro's app-active/navigation
// activity evidence (see the 2026-09-18 attendance redesign brief §7-10).
// Plain module state rather than a React hook/context — both DeliveryShell
// (app foreground/background, from the native bridge) and NavigateButton
// (navigation taps, anywhere it renders in the delivery portal) need to
// queue events without being related components in the tree, the same
// singleton style captureNativeMessagesGlobally already uses for FCM tokens.
import { onNativeMessage } from "./nativeBridge";
import { logActivityEvents, type ActivityEventPayload } from "@/hooks/api/attendance/useDeliveryAttendanceApi";

let buffer: ActivityEventPayload[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let stopNativeListener: (() => void) | null = null;
// The most recent order a "Navigate" tap opened, while we're still waiting
// to see the app come back to the foreground — see §9's navigation_started
// / navigation_returned pairing. Cleared once matched or once a new
// navigation_started replaces it.
let pendingNavigationOrderId: string | null = null;

const FLUSH_INTERVAL_MS = 30_000;
const MAX_BUFFER_SIZE = 10;

function flush() {
  if (buffer.length === 0) return;
  const events = buffer;
  buffer = [];
  void logActivityEvents(events);
}

export function queueActivityEvent(event: ActivityEventPayload) {
  buffer.push(event);
  if (buffer.length >= MAX_BUFFER_SIZE) flush();
}

/** Navigation taps are a discrete, meaningful event — flush right away rather than waiting for the periodic timer. */
export function queueAndFlushActivityEvent(event: ActivityEventPayload) {
  if (event.type === "navigation_started") pendingNavigationOrderId = event.relatedOrderId ?? null;
  queueActivityEvent(event);
  flush();
}

/** Convenience wrapper for every NavigateButton `onNavigate` call site. */
export function logNavigationStarted(orderId: string) {
  queueAndFlushActivityEvent({ type: "navigation_started", at: new Date().toISOString(), relatedOrderId: orderId });
}

/** Mount once (DeliveryShell) — safe to call from multiple mounts, only the first actually starts anything. Returns an unsubscribe/stop function. */
export function startActivityEventBatcher(): () => void {
  if (flushTimer) return () => {};

  flushTimer = setInterval(flush, FLUSH_INTERVAL_MS);
  const onUnload = () => flush();
  if (typeof window !== "undefined") window.addEventListener("beforeunload", onUnload);

  stopNativeListener = onNativeMessage((message) => {
    if (message.type === "APP_FOREGROUND") {
      queueActivityEvent({ type: "app_foreground", at: message.at });
      if (pendingNavigationOrderId) {
        queueActivityEvent({ type: "navigation_returned", at: message.at, relatedOrderId: pendingNavigationOrderId });
        pendingNavigationOrderId = null;
      }
    } else if (message.type === "APP_BACKGROUND") {
      queueActivityEvent({ type: "app_background", at: message.at });
    }
  });

  return () => {
    if (flushTimer) clearInterval(flushTimer);
    flushTimer = null;
    if (typeof window !== "undefined") window.removeEventListener("beforeunload", onUnload);
    stopNativeListener?.();
    stopNativeListener = null;
    flush();
  };
}
