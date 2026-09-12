import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { Warehouse } from "@/types";

export function useDeliveryWarehousesListApi() {
  return useApiQuery<Warehouse[]>(["delivery", "warehouses"], API_URLS.warehouses.list());
}
