import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { InventoryAdjustment, PaginatedResult } from "@/types";

export function useInventoryAdjustmentsListApi(targetUserId: string) {
  const query = buildQuery({ targetUserId });
  return useApiQuery<PaginatedResult<InventoryAdjustment>>(
    ["admin", "inventory-adjustments", targetUserId],
    `${API_URLS.inventoryAdjustments.list()}${query}`,
    { enabled: !!targetUserId },
  );
}

export interface CreateInventoryAdjustmentPayload {
  targetUserId: string;
  filledDelta?: Record<string, number>;
  emptyDelta?: Record<string, number>;
  reason: string;
  adjustWarehouse: boolean;
  warehouseId?: string;
}

export function useCreateInventoryAdjustmentApi() {
  return useApiMutation<InventoryAdjustment, CreateInventoryAdjustmentPayload>({
    method: "POST",
    url: API_URLS.inventoryAdjustments.create(),
    invalidateKeys: [["admin", "inventory-adjustments"], ["users"]],
  });
}
