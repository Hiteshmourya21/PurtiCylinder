import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { NearbyOrder, Order, OrderEvent, PaginatedResult } from "@/types";
import type { OrderFilters } from "./useOrdersApi";

export function useDeliveryOrdersListApi(filters: OrderFilters = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<Order>>(
    ["delivery", "orders", "list", JSON.stringify(filters)],
    `${API_URLS.orders.list()}${query}`,
  );
}

export function useDeliveryOrderDetailApi(id: string | undefined) {
  return useApiQuery<Order>(["delivery", "orders", "detail", id], API_URLS.orders.detail(id ?? ""), {
    enabled: !!id,
  });
}

export function useDeliveryOrderActivityApi(id: string | undefined) {
  return useApiQuery<OrderEvent[]>(["delivery", "orders", "activity", id], API_URLS.orders.activity(id ?? ""), {
    enabled: !!id,
  });
}

export function useDeliveryNearbyOrdersApi() {
  return useApiQuery<NearbyOrder[]>(["delivery", "nearby-orders"], API_URLS.delivery.nearbyOrders(), {
    refetchInterval: 30_000,
  });
}

export function useDeliveryPickupOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.pickup(variables.orderId),
    // Pickup loads the order's cylinders onto the agent's truck
    // (User.filledInventory) — without invalidating "me" too, the truck
    // stock shown in the UI (and the CompleteDeliveryDialog's client-side
    // "enough in truck?" check) stays stale until a full page reload, which
    // wipes any in-progress delivery-dialog state (amount typed, payment
    // checkbox, etc.) — a real incident traced back to exactly this.
    invalidateKeys: [["delivery", "orders"], ["delivery", "me"]],
  });
}

export function useDeliveryInTransitOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.inTransit(variables.orderId),
    invalidateKeys: [["delivery", "orders"]],
  });
}

interface DeliverPayload {
  orderId: string;
  deliveredQuantity: Record<string, number>;
  collectedEmpties?: Record<string, number>;
  payment?: { amount: number; method: string; receiptNumber?: string };
  otp?: string;
}

export function useDeliveryDeliverOrderApi() {
  return useApiMutation<Order, DeliverPayload>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.deliver(variables.orderId),
    body: ({ orderId: _orderId, ...rest }) => rest,
    // Delivering subtracts from the agent's truck stock — see the note on
    // useDeliveryPickupOrderApi for why "me" must be invalidated here too.
    invalidateKeys: [["delivery", "orders"], ["delivery", "me"]],
  });
}
