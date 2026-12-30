import { useQueryClient } from "@tanstack/react-query";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AgentHandover, BusinessDay, DayCloseToday, NoteCount, PaginatedResult } from "@/types";

const DAY_CLOSE_KEY = ["admin", "day-close"];

// Agents keep collecting while this is open, so it is refreshed by itself.
export function useDayCloseApi(options?: { enabled?: boolean }) {
  return useApiQuery<DayCloseToday>([...DAY_CLOSE_KEY, "today"], API_URLS.dayClose.today(), {
    enabled: options?.enabled,
    refetchInterval: 60_000,
  });
}

export function useBusinessDaysApi(page: number, limit: number) {
  return useApiQuery<PaginatedResult<BusinessDay>>(
    [...DAY_CLOSE_KEY, "days", page, limit],
    `${API_URLS.dayClose.days()}${buildQuery({ page, limit })}`,
  );
}

export function useHandoversApi(date: string, enabled: boolean) {
  return useApiQuery<AgentHandover[]>(
    [...DAY_CLOSE_KEY, "handovers", date],
    `${API_URLS.dayClose.handovers()}${buildQuery({ date })}`,
    { enabled },
  );
}

export interface SettlePayload {
  agentId: string;
  expectedCash: number;
  notes: NoteCount;
  reason?: string;
  empties?: Record<string, number>;
  warehouseId?: string;
}

export function useSettleHandoverApi() {
  const queryClient = useQueryClient();
  return useApiMutation<AgentHandover, SettlePayload>(
    {
      method: "POST",
      url: API_URLS.dayClose.settle(),
      // Cash, the agent's truck and godown stock all change.
      invalidateKeys: [["admin"], ["users"], ["notifications"]],
    },
    // A refusal usually means the amount moved while counting.
    { onError: () => queryClient.invalidateQueries({ queryKey: DAY_CLOSE_KEY }) },
  );
}

export function useCloseDayApi() {
  return useApiMutation<BusinessDay, { date: string }>({
    method: "POST",
    url: API_URLS.dayClose.close(),
    invalidateKeys: [DAY_CLOSE_KEY],
  });
}
