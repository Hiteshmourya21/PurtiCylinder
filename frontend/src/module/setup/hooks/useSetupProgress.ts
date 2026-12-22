import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import type { Warehouse } from "@/types";

// English keys: translate them where they are shown.
export const SETUP_STEPS = [
  { key: "prices", label: "Prices" },
  { key: "stock", label: "Stock" },
  { key: "agent", label: "Agent" },
  { key: "upi", label: "UPI" },
] as const;

export type SetupStep = (typeof SETUP_STEPS)[number]["key"];

export const hasStock = (warehouse: Warehouse) =>
  [warehouse.filledStock, warehouse.emptyStock].some((stock) => Object.values(stock).some((count) => count !== 0));

/** What is set up is read from the agency itself, so it is right however it was entered. */
export function useSetupProgress() {
  const config = useAgencyConfigurationApi();
  const warehouses = useWarehousesListApi();
  const agents = useUsersListApi("delivery_agent", { limit: 5 });
  const queries = [config, warehouses, agents];

  if (!config.data || !warehouses.data || !agents.data) {
    return {
      data: null,
      error: queries.find((query) => query.isError)?.error ?? null,
      retry: () => queries.filter((query) => query.isError).forEach((query) => query.refetch()),
    };
  }
  const { cylinderTypes, defaultCylinderPrices, upiId } = config.data.businessConfig;
  const isDone: Record<SetupStep, boolean> = {
    prices: cylinderTypes.length > 0 && cylinderTypes.every((type) => defaultCylinderPrices[type] > 0),
    stock: warehouses.data.some(hasStock),
    agent: agents.data.total > 0,
    upi: !!upiId,
  };
  return {
    data: {
      config: config.data,
      // Signing up creates one, so there always is a default.
      warehouse: warehouses.data.find((warehouse) => warehouse.isDefault) ?? warehouses.data[0],
      agents: agents.data.data,
      isDone,
    },
    error: null,
    retry: () => undefined,
  };
}
