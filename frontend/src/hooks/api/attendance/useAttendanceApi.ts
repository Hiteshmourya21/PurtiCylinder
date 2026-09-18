import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AttendanceRecord, PaginatedResult, Shift } from "@/types";

// Admin view — attendance across the whole agency (or one agent at a time).
export function useAttendanceListApi(filters: { userId?: string; from?: string; to?: string } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<AttendanceRecord>>(
    ["admin", "attendance", "list", JSON.stringify(filters)],
    `${API_URLS.attendance.list()}${query}`,
  );
}

export function useMarkLeaveApi() {
  return useApiMutation<AttendanceRecord, { userId: string; date: string }>({
    method: "POST",
    url: API_URLS.attendance.markLeave(),
    invalidateKeys: [["admin", "attendance"]],
  });
}

export function useShiftsListApi() {
  return useApiQuery<Shift[]>(["admin", "shifts"], API_URLS.attendance.shifts());
}

export function useCreateShiftApi() {
  return useApiMutation<Shift, { name: string; startTime: string; endTime: string; graceMinutes?: number }>({
    method: "POST",
    url: API_URLS.attendance.shifts(),
    invalidateKeys: [["admin", "shifts"]],
  });
}

export function useDeleteShiftApi() {
  return useApiMutation<void, { id: string }>({
    method: "DELETE",
    url: (variables) => API_URLS.attendance.deleteShift(variables.id),
    invalidateKeys: [["admin", "shifts"]],
  });
}

export function useAssignShiftApi() {
  return useApiMutation<void, { userId: string; shiftId: string | null }>({
    method: "PATCH",
    url: (variables) => API_URLS.attendance.assignShift(variables.userId),
    body: ({ shiftId }) => ({ shiftId }),
    invalidateKeys: [["users"]],
  });
}
