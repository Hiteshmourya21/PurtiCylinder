import type { DateRange } from "@/components/DateRangeFilter";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import type { MoneyHistoryRow } from "@/types";
import { exactPeriod } from "@/utils/statementUrl";

export interface MoneyHistoryFilters {
  range: DateRange;
  personId?: string;
  /** The last row of the page before this one. */
  after?: { at: string; id: string };
}

export function useMoneyHistoryApi({ range, personId, after }: MoneyHistoryFilters) {
  const query = buildQuery({
    ...exactPeriod(range),
    personId,
    beforeAt: after?.at,
    beforeId: after?.id,
  });
  // Always fresh: it is where an owner looks right after something happened.
  return useApiQuery<{ data: MoneyHistoryRow[]; hasMore: boolean }>(
    ["admin", "money-history", query],
    `${API_URLS.moneyHistory()}${query}`,
    { staleTime: 0 },
  );
}
