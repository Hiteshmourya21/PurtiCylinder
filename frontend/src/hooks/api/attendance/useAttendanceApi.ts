import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type {
  AttendanceActivityTimeline,
  AttendanceCalendarDay,
  AttendanceRecord,
  AttendanceRecordStatus,
  PaginatedResult,
  Shift,
} from "@/types";

// Admin view — attendance across the whole agency (or one agent at a time).
export function useAttendanceListApi(filters: { userId?: string; from?: string; to?: string } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<AttendanceRecord>>(
    ["admin", "attendance", "list", JSON.stringify(filters)],
    `${API_URLS.attendance.list()}${query}`,
  );
}

export function useAgentActivityTimelineApi(userId: string, date?: string) {
  const query = buildQuery({ date });
  return useApiQuery<AttendanceActivityTimeline>(
    ["admin", "attendance", "timeline", userId, date],
    `${API_URLS.attendance.agentTimeline(userId)}${query}`,
  );
}

export function useAgentAttendanceCalendarApi(userId: string, from: string, to: string) {
  const query = buildQuery({ from, to });
  return useApiQuery<AttendanceCalendarDay[]>(
    ["admin", "attendance", "calendar", userId, from, to],
    `${API_URLS.attendance.agentCalendar(userId)}${query}`,
  );
}

export interface CorrectAttendancePayload {
  id: string;
  sessions?: { clockInAt: string; clockOutAt?: string }[];
  status?: AttendanceRecordStatus;
  reason: string;
}

export function useCorrectAttendanceApi() {
  return useApiMutation<AttendanceRecord, CorrectAttendancePayload>({
    method: "PATCH",
    url: (variables) => API_URLS.attendance.correctRecord(variables.id),
    body: ({ id: _id, ...rest }) => rest,
    invalidateKeys: [["admin", "attendance"]],
  });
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

export function useSetShiftActiveApi() {
  return useApiMutation<Shift, { id: string; isActive: boolean }>({
    method: "PATCH",
    url: (variables) => API_URLS.attendance.setShiftActive(variables.id),
    body: ({ isActive }) => ({ isActive }),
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
