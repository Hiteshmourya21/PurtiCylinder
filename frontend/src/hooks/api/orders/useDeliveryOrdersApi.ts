import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type {
  ClosedShortReason,
  FailedVisitReason,
  NearbyOrder,
  Order,
  OrderEvent,
  OrderSettlement,
  PaginatedResult,
} from "@/types";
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

export function useDeliveryTakeOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.take(variables.orderId),
    invalidateKeys: [["delivery", "orders"], ["delivery", "nearby-orders"], ["delivery", "active-by-proximity"]],
  });
}

// Delivery Pro's "nearest drop" — the agent's OWN active deliveries sorted
// by distance from their current location (distinct from nearby-orders
// above, which is unassigned/pull-based). Same response shape (NearbyOrder)
// as nearby-orders since both are "order + distanceKm".
export function useDeliveryActiveByProximityApi(enabled: boolean) {
  return useApiQuery<NearbyOrder[]>(["delivery", "active-by-proximity"], API_URLS.delivery.activeByProximity(), {
    enabled,
    refetchInterval: 30_000,
  });
}

export function useDeliveryRequestExtraLoadApi() {
  return useApiMutation<Order, { orderId: string; quantity: Record<string, number>; note?: string }>({
    method: "POST",
    url: (variables) => API_URLS.orders.extraLoad(variables.orderId),
    body: ({ quantity, note }) => ({ quantity, note }),
    invalidateKeys: [["delivery", "orders"]],
  });
}

export function useDeliveryPickupOrderApi() {
  return useApiMutation<Order, { orderId: string; extraQuantity?: Record<string, number>; fromGodown?: Record<string, number> }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.pickup(variables.orderId),
    body: ({ extraQuantity, fromGodown }) => ({ extraQuantity, fromGodown }),
    // Pickup loads the order's cylinders onto the agent's truck
    // (User.filledInventory) — without invalidating "me" too, the truck
    // stock shown in the UI (and the delivery steps' client-side
    // "enough in truck?" check) stays stale until a full page reload, which
    // wipes any in-progress delivery state (amount typed, payment
    // checkbox, etc.) — a real incident traced back to exactly this.
    invalidateKeys: [["delivery", "orders"], ["delivery", "me"]],
  });
}

export function useDeliveryLoadTruckApi() {
  return useApiMutation<
    { loaded: number },
    { orderIds: string[]; warehouseId: string; quantity: Record<string, number> }
  >({
    method: "PATCH",
    url: API_URLS.orders.loadTruck(),
    invalidateKeys: [["delivery", "orders"], ["delivery", "me"]],
  });
}

export function useDeliveryLoadMoreApi() {
  return useApiMutation<Order, { orderId: string; quantity: Record<string, number> }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.loadMore(variables.orderId),
    body: ({ quantity }) => ({ quantity }),
    invalidateKeys: [["delivery", "orders"], ["delivery", "me"]],
  });
}

export function useDeliveryCompleteOrderApi() {
  return useApiMutation<Order, { orderId: string; reason?: ClosedShortReason; settlements?: OrderSettlement[] }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.completeMine(variables.orderId),
    body: ({ reason, settlements }) => ({ reason, settlements }),
    invalidateKeys: [["delivery"]],
  });
}

export function useDeliveryInTransitOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.inTransit(variables.orderId),
    invalidateKeys: [["delivery", "orders"]],
  });
}

export function useDeliveryVisitFailedApi() {
  return useApiMutation<Order, { orderId: string; reason: FailedVisitReason; note?: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.visitFailed(variables.orderId),
    body: ({ reason, note }) => ({ reason, note }),
    invalidateKeys: [["delivery", "orders"]],
  });
}

interface DeliverPayload {
  orderId: string;
  deliveredQuantity: Record<string, number>;
  collectedEmpties?: Record<string, number>;
  payments?: { amount: number; method: string; receiptNumber?: string }[];
  otp?: string;
  // The customer said they don't want the undelivered cylinders.
  restNotNeeded?: boolean;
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
