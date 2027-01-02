import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { Warehouse } from "@/types";

const WAREHOUSES_KEY = ["admin", "warehouses"];
const EXPENSES_KEY = ["admin", "expenses"];

export function useWarehousesListApi() {
  return useApiQuery<Warehouse[]>(WAREHOUSES_KEY, API_URLS.warehouses.list());
}

export function useLowStockApi() {
  return useApiQuery<{ cylinderType: string; filledStock: number; threshold: number }[]>(
    ["admin", "warehouses", "low-stock"],
    API_URLS.warehouses.lowStock(),
  );
}

export function useManualAdjustmentApi() {
  return useApiMutation<
    Warehouse,
    { warehouseId: string; filled?: Record<string, number>; empty?: Record<string, number>; factory?: Record<string, number>; note: string }
  >({
    method: "POST",
    url: (variables) => API_URLS.warehouses.adjust(variables.warehouseId),
    body: ({ warehouseId: _warehouseId, ...rest }) => rest,
    invalidateKeys: [WAREHOUSES_KEY],
  });
}

export function useCreateWarehouseApi() {
  return useApiMutation<Warehouse, { name: string; address?: string; isDefault?: boolean }>({
    method: "POST",
    url: API_URLS.warehouses.create(),
    invalidateKeys: [WAREHOUSES_KEY],
  });
}

export type FactoryTrade = "buy" | "out" | "in" | "faulty" | "giveBack";

const TRADE_URL: Record<FactoryTrade, (id: string) => string> = {
  buy: API_URLS.warehouses.buy,
  out: API_URLS.warehouses.factoryOut,
  in: API_URLS.warehouses.factoryIn,
  faulty: API_URLS.warehouses.faultyOut,
  giveBack: API_URLS.warehouses.giveBack,
};

export function useFactoryTradeApi(trade: FactoryTrade) {
  return useApiMutation<
    Warehouse,
    {
      warehouseId: string;
      quantities: Record<string, number>;
      arriveAs?: "filled" | "empty";
      cylinderCost?: number;
      gasCost?: number;
      otherCost?: number;
      refund?: number;
      note?: string;
    }
  >({
    method: "POST",
    url: (variables) => TRADE_URL[trade](variables.warehouseId),
    body: ({ warehouseId: _warehouseId, ...rest }) => rest,
    // What was paid shows in the month's expenses.
    invalidateKeys: [WAREHOUSES_KEY, EXPENSES_KEY],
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
