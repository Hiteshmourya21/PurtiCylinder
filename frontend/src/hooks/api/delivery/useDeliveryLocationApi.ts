import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useUpdateOwnLocationApi() {
  return useApiMutation<User, { lat: number; lng: number }>({
    method: "PATCH",
    url: API_URLS.delivery.location(),
  });
}

export function useSetAvailabilityApi() {
  return useApiMutation<User, { isAvailable: boolean }>({
    method: "PATCH",
    url: API_URLS.delivery.availability(),
    invalidateKeys: [["delivery", "me"]],
  });
}

export function useTruckStockApi(kind: "empty" | "filled" | "faulty" | "load") {
  return useApiMutation<User, { warehouseId: string; quantities: Record<string, number> }>({
    method: "PATCH",
    url: {
      empty: API_URLS.delivery.returnEmpties,
      filled: API_URLS.delivery.returnFilled,
      faulty: API_URLS.cylinderProblems.returnFaulty,
      load: API_URLS.delivery.loadSpare,
    }[kind](),
    invalidateKeys: [["delivery", "me"], ["delivery", "warehouses"]],
  });
}
