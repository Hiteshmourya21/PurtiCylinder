import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AttendanceRecord, PaginatedResult } from "@/types";

// Admin view — attendance across the whole agency (or one agent at a time).
export function useAttendanceListApi(filters: { userId?: string; from?: string; to?: string } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<AttendanceRecord>>(
    ["admin", "attendance", "list", JSON.stringify(filters)],
    `${API_URLS.attendance.list()}${query}`,
  );
}
