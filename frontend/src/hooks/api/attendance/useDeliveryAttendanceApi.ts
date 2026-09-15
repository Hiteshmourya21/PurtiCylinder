import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AttendanceRecord, AttendanceStatus, PaginatedResult } from "@/types";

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
