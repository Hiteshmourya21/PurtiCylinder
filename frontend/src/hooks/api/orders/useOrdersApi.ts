import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { Order } from "@/types";

const ORDERS_KEY = ["admin", "orders"];

export function useOrdersListApi() {
  return useApiQuery<Order[]>(ORDERS_KEY, API_URLS.orders.list());
}

export function usePlaceOrderApi() {
  return useApiMutation<Order, { consumerId: string; quantity: Record<string, number>; warehouseId?: string }>({
    method: "POST",
    url: API_URLS.orders.place(),
    invalidateKeys: [ORDERS_KEY],
  });
}

export function useAssignDeliveryAgentApi() {
  return useApiMutation<Order, { orderId: string; deliveryAgentId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.assign(variables.orderId),
    invalidateKeys: [ORDERS_KEY],
  });
}

export function useCancelOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.cancel(variables.orderId),
    invalidateKeys: [ORDERS_KEY],
  });
}
