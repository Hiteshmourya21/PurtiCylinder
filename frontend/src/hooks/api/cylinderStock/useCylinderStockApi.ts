import type { DateRange } from "@/components/DateRangeFilter";
import type { FeedPosition } from "@/components/FeedPager";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import type { CylinderHistoryGroup, CylinderHistoryRow, CylinderOverview } from "@/types";
import { exactPeriod } from "@/utils/statementUrl";

// Under "warehouses", so that every stock change refreshes them too. Always
// fresh: deliveries move cylinders as well, and they are saved by someone else.
export function useCylinderOverviewApi() {
  return useApiQuery<CylinderOverview>(["admin", "warehouses", "overview"], API_URLS.cylinderStock.overview(), {
    staleTime: 0,
  });
}

export function useCylinderHistoryApi({
  range,
  group,
  warehouseId,
  after,
}: {
  range: DateRange;
  group?: CylinderHistoryGroup;
  warehouseId?: string;
  after?: FeedPosition;
}) {
  const query = buildQuery({
    ...exactPeriod(range),
    group,
    warehouseId,
    beforeAt: after?.at,
    beforeId: after?.id,
  });
  return useApiQuery<{ data: CylinderHistoryRow[]; hasMore: boolean }>(
    ["admin", "warehouses", "history", query],
    `${API_URLS.cylinderStock.history()}${query}`,
    { staleTime: 0 },
  );
}
