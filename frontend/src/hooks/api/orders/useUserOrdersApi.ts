import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { Order, OrderEvent, OrderRating, OrderTracking, PaginatedResult, TaxInvoiceState } from "@/types";
import type { OrderFilters } from "./useOrdersApi";

export function useUserOrdersListApi(filters: OrderFilters = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<Order>>(
    ["user", "orders", "list", JSON.stringify(filters)],
    `${API_URLS.orders.list()}${query}`,
  );
}

export function useUserOrderDetailApi(id: string | undefined) {
  return useApiQuery<Order>(["user", "orders", "detail", id], API_URLS.orders.detail(id ?? ""), { enabled: !!id });
}

export function useUserOrderActivityApi(id: string | undefined) {
  return useApiQuery<OrderEvent[]>(["user", "orders", "activity", id], API_URLS.orders.activity(id ?? ""), {
    enabled: !!id,
  });
}

export function useUserOrderTrackingApi(id: string | undefined, options?: { refetchInterval?: number }) {
  return useApiQuery<OrderTracking>(["user", "orders", "tracking", id], API_URLS.orders.tracking(id ?? ""), {
    enabled: !!id,
    refetchInterval: options?.refetchInterval,
  });
}

export function useUserTaxInvoiceApi(orderId: string, enabled: boolean) {
  return useApiQuery<TaxInvoiceState>(["user", "orders", "tax-invoice", orderId], API_URLS.orders.taxInvoice(orderId), {
    enabled,
  });
}

export function useUserPlaceOrderApi() {
  return useApiMutation<
    Order,
    {
      quantity: Record<string, number>;
      warehouseId?: string;
      // Delivery Pro only — a preferred delivery window; admin/manager
      // confirms or adjusts it afterward. See OrdersService.confirmSlot.
      requestedSlot?: { windowStart: string; windowEnd: string };
    }
  >({
    method: "POST",
    url: API_URLS.orders.place(),
    invalidateKeys: [["user", "orders"]],
  });
}

export function useUserRateOrderApi() {
  return useApiMutation<OrderRating, { orderId: string; stars: number; note: string }>({
    method: "PATCH",
    url: ({ orderId }) => API_URLS.orders.rating(orderId),
    body: ({ stars, note }) => ({ stars, note }),
    invalidateKeys: [["user", "orders"]],
  });
}

export function useUserCancelOrderApi() {
  return useApiMutation<Order, { orderId: string; reason: string; note?: string }>({
    method: "PATCH",
    url: ({ orderId }) => API_URLS.orders.cancelMine(orderId),
    body: ({ reason, note }) => ({ reason, note }),
    invalidateKeys: [["user", "orders"]],
  });
}

export function useUserVerifyOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.verifyCustomer(variables.orderId),
    invalidateKeys: [["user", "orders"]],
  });
}
