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

export function useCollectEmptiesApi() {
  return useApiMutation<User, { customerId: string; quantities: Record<string, number> }>({
    method: "PATCH",
    url: API_URLS.delivery.collectEmpties(),
    invalidateKeys: [["delivery", "me"]],
  });
}

export function useReturnEmptiesApi() {
  return useApiMutation<User, { warehouseId: string; quantities: Record<string, number> }>({
    method: "PATCH",
    url: API_URLS.delivery.returnEmpties(),
    invalidateKeys: [["delivery", "me"]],
  });
}
