import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { deliveryRequest } from "@/utils/api/request";
import type { AgentActivityEventType, AttendanceRecord, AttendanceStatus, PaginatedResult } from "@/types";

export function useDeliveryAttendanceStatusApi() {
  return useApiQuery<AttendanceStatus>(["delivery", "attendance", "status"], API_URLS.attendance.status());
}

export function useDeliveryAttendanceHistoryApi(filters: { page?: number; limit?: number } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<AttendanceRecord>>(
    ["delivery", "attendance", "me", JSON.stringify(filters)],
    `${API_URLS.attendance.me()}${query}`,
  );
}

interface ClockPayload {
  lat?: number;
  lng?: number;
}

// Called once per app open — idempotent, only ever starts the day's first
// session. Deliberately bypasses the shared useApiMutation wrapper (always
// toasts on error) — this is silent by design (see DeliveryShell's mount
// effect); the caller invalidates the attendance query keys itself once
// this resolves, since there's no mutation hook doing it automatically.
export async function autoClockIn(payload: ClockPayload): Promise<AttendanceRecord | null> {
  try {
    return await deliveryRequest<AttendanceRecord>("POST", API_URLS.attendance.autoClockIn(), { data: payload });
  } catch {
    return null;
  }
}

// Explicit — only reachable after a manual clock-out (see ClockInOutCard).
export function useDeliveryClockInApi() {
  return useApiMutation<AttendanceRecord, ClockPayload>({
    method: "POST",
    url: API_URLS.attendance.clockIn(),
    invalidateKeys: [["delivery", "attendance"]],
  });
}

export function useDeliveryClockOutApi() {
  return useApiMutation<AttendanceRecord, ClockPayload>({
    method: "POST",
    url: API_URLS.attendance.clockOut(),
    invalidateKeys: [["delivery", "attendance"]],
  });
}

export interface ActivityEventPayload {
  type: AgentActivityEventType;
  at: string;
  relatedOrderId?: string;
}

// Best-effort telemetry (app foreground/background, navigation taps) —
// deliberately bypasses the shared useApiMutation wrapper, which always
// toasts on error. Losing a background-connectivity blip shouldn't
// interrupt an agent mid-delivery; failures here are silently swallowed.
export async function logActivityEvents(events: ActivityEventPayload[]): Promise<void> {
  if (events.length === 0) return;
  try {
    await deliveryRequest<void>("POST", API_URLS.attendance.activityEvents(), { data: { events } });
  } catch {
    // best-effort — see comment above
  }
}
