import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { InventoryMovement, PaginatedResult, Warehouse } from "@/types";

const WAREHOUSES_KEY = ["admin", "warehouses"];
const MOVEMENTS_KEY = ["admin", "warehouses", "movements"];

export function useWarehousesListApi() {
  return useApiQuery<Warehouse[]>(WAREHOUSES_KEY, API_URLS.warehouses.list());
}

export function useLowStockApi() {
  return useApiQuery<{ cylinderType: string; filledStock: number; threshold: number }[]>(
    ["admin", "warehouses", "low-stock"],
    API_URLS.warehouses.lowStock(),
  );
}

export interface MovementFilters {
  type?: string;
  warehouseId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export function useMovementsListApi(filters: MovementFilters = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<InventoryMovement>>(
    [...MOVEMENTS_KEY, JSON.stringify(filters)],
    `${API_URLS.warehouses.allMovements()}${query}`,
  );
}

export function useManualAdjustmentApi() {
  return useApiMutation<
    Warehouse,
    { warehouseId: string; filled?: Record<string, number>; empty?: Record<string, number>; note: string }
  >({
    method: "POST",
    url: (variables) => API_URLS.warehouses.adjust(variables.warehouseId),
    body: ({ warehouseId: _warehouseId, ...rest }) => rest,
    invalidateKeys: [WAREHOUSES_KEY, MOVEMENTS_KEY],
  });
}

export function useCreateWarehouseApi() {
  return useApiMutation<Warehouse, { name: string; address?: string; isDefault?: boolean }>({
    method: "POST",
    url: API_URLS.warehouses.create(),
    invalidateKeys: [WAREHOUSES_KEY, MOVEMENTS_KEY],
  });
}

export function useFactoryMovementApi(direction: "in" | "out" | "faulty") {
  return useApiMutation<Warehouse, { warehouseId: string; quantities: Record<string, number> }>({
    method: "POST",
    url: (variables) =>
      ({
        in: API_URLS.warehouses.factoryIn,
        out: API_URLS.warehouses.factoryOut,
        faulty: API_URLS.warehouses.faultyOut,
      })[direction](variables.warehouseId),
    // warehouseId is only for the URL — FactoryMovementDto's whitelist only
    // knows about `quantities`.
    body: ({ quantities }) => ({ quantities }),
    invalidateKeys: [WAREHOUSES_KEY, MOVEMENTS_KEY],
  });
}

export function useTransferStockApi() {
  return useApiMutation<
    void,
    {
      warehouseId: string;
      toWarehouseId: string;
      filled?: Record<string, number>;
      empty?: Record<string, number>;
    }
  >({
    method: "POST",
    url: (variables) => API_URLS.warehouses.transfer(variables.warehouseId),
    // warehouseId (the source) is only for the URL — TransferStockDto's
    // whitelist only knows about toWarehouseId/filled/empty.
    body: ({ warehouseId: _warehouseId, ...rest }) => rest,
    invalidateKeys: [WAREHOUSES_KEY, MOVEMENTS_KEY],
  });
}
