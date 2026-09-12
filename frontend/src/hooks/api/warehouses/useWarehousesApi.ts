import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { Warehouse } from "@/types";

const WAREHOUSES_KEY = ["admin", "warehouses"];

export function useWarehousesListApi() {
  return useApiQuery<Warehouse[]>(WAREHOUSES_KEY, API_URLS.warehouses.list());
}

export function useCreateWarehouseApi() {
  return useApiMutation<Warehouse, { name: string; address?: string; isDefault?: boolean }>({
    method: "POST",
    url: API_URLS.warehouses.create(),
    invalidateKeys: [WAREHOUSES_KEY],
  });
}

export function useFactoryMovementApi(direction: "in" | "out") {
  return useApiMutation<Warehouse, { warehouseId: string; quantities: Record<string, number> }>({
    method: "POST",
    url: (variables) =>
      direction === "in"
        ? API_URLS.warehouses.factoryIn(variables.warehouseId)
        : API_URLS.warehouses.factoryOut(variables.warehouseId),
    // warehouseId is only for the URL — FactoryMovementDto's whitelist only
    // knows about `quantities`.
    body: ({ quantities }) => ({ quantities }),
    invalidateKeys: [WAREHOUSES_KEY],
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
    invalidateKeys: [WAREHOUSES_KEY],
  });
}
