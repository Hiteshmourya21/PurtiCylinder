import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type {
  AgentRatings,
  TaxInvoice,
  TaxInvoiceState,
  AssignmentSuggestions,
  ClosedShortReason,
  OrderSettlement,
  Order,
  OrderEvent,
  OrderTracking,
  PaginatedResult,
  PaymentRecord,
  PendingManagerActionResult,
  RefillDue,
} from "@/types";

// A manager whose grant for this action has 2-step verification on gets
// PendingManagerActionResult back instead of the usual Order — see
// isPendingManagerAction in utils/format.ts, which every call site below
// must check before treating the result as a real Order.
type OrderOrPending = Order | PendingManagerActionResult;

export interface OrderFilters {
  status?: string;
  paymentStatus?: string;
  deliveryAgent?: string;
  consumer?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
  // Delivery Pro delivery slots — orders with a customer-proposed window
  // still awaiting confirmation. The Action Center card is the only consumer.
  needsSlotConfirmation?: boolean;
  // Part-delivered orders where the customer doesn't need the rest.
  restNotNeeded?: boolean;
  // Orders whose agent is waiting for permission to load extra cylinders.
  extraLoadPending?: boolean;
  // Orders nobody took at the door, waiting for a decision.
  visitFailed?: boolean;
}

export function useOrdersListApi(filters: OrderFilters = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<Order>>(
    ["orders", "list", JSON.stringify(filters)],
    `${API_URLS.orders.list()}${query}`,
  );
}

export function useRefillDueApi(limit: number) {
  return useApiQuery<{ data: RefillDue[]; total: number }>(
    ["orders", "refill-due", limit],
    `${API_URLS.orders.refillDue()}${buildQuery({ limit })}`,
  );
}

export function useOrderDetailApi(id: string | undefined) {
  return useApiQuery<Order>(["orders", "detail", id], API_URLS.orders.detail(id ?? ""), { enabled: !!id });
}

export function useOrderActivityApi(id: string | undefined) {
  return useApiQuery<OrderEvent[]>(["orders", "activity", id], API_URLS.orders.activity(id ?? ""), {
    enabled: !!id,
  });
}

export function useOrderTrackingApi(id: string | undefined, options?: { refetchInterval?: number }) {
  return useApiQuery<OrderTracking>(["orders", "tracking", id], API_URLS.orders.tracking(id ?? ""), {
    enabled: !!id,
    refetchInterval: options?.refetchInterval,
  });
}

export function usePlaceOrderApi() {
  return useApiMutation<OrderOrPending, { consumerId: string; quantity: Record<string, number>; warehouseId?: string }>({
    method: "POST",
    url: API_URLS.orders.place(),
    invalidateKeys: [["orders"], ["admin", "dashboard"]],
  });
}

// Delivery Pro's "assisted assignment" panel — ranked agent suggestions for
// a pending order. Only fetched when the dialog is actually open (`enabled`)
// — no point calling it for every order row in the table.
export function useAssignmentSuggestionsApi(orderId: string | undefined, enabled: boolean) {
  return useApiQuery<AssignmentSuggestions>(
    ["orders", "assignment-suggestions", orderId],
    API_URLS.orders.assignmentSuggestions(orderId ?? ""),
    { enabled: !!orderId && enabled },
  );
}

export function useAssignDeliveryAgentApi() {
  return useApiMutation<
    OrderOrPending,
    {
      orderId: string;
      deliveryAgentId: string;
      priority?: "normal" | "high" | "urgent" | null;
      expectedDeliveryBy?: string;
      reason?: string;
    }
  >({
    method: "PATCH",
    url: (variables) => API_URLS.orders.assign(variables.orderId),
    invalidateKeys: [["orders"], ["admin", "delivery-exceptions"]],
  });
}

export function useVisitAgainApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.visitAgain(variables.orderId),
    invalidateKeys: [["orders"]],
  });
}

export function useCancelOrderApi() {
  return useApiMutation<OrderOrPending, { orderId: string; reason?: string; returnToWarehouse?: boolean }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.cancel(variables.orderId),
    body: ({ reason, returnToWarehouse }) => ({ reason, returnToWarehouse }),
    invalidateKeys: [["notifications"], ["orders"]],
  });
}

// Closes a part-delivered order with what was handed over. Re-bills the order
// and can credit the customer's ledger, so both are refreshed.
export function useCompletePartialOrderApi() {
  return useApiMutation<
    OrderOrPending,
    { orderId: string; reason: ClosedShortReason; note?: string; returnToWarehouse?: boolean; settlements?: OrderSettlement[] }
  >({
    method: "PATCH",
    url: (variables) => API_URLS.orders.completePartial(variables.orderId),
    body: ({ orderId: _orderId, ...rest }) => rest,
    invalidateKeys: [["notifications"], ["orders"], ["admin"]],
  });
}

export function useRejectCompletionApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.rejectCompletion(variables.orderId),
    invalidateKeys: [["notifications"], ["orders"]],
  });
}

export function useDecideExtraLoadApi() {
  return useApiMutation<OrderOrPending, { orderId: string; approve: boolean; quantity?: Record<string, number> }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.extraLoad(variables.orderId),
    body: ({ approve, quantity }) => ({ approve, quantity }),
    invalidateKeys: [["notifications"], ["orders"]],
  });
}

export function usePickupOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.pickup(variables.orderId),
    invalidateKeys: [["orders"]],
  });
}

export function useInTransitOrderApi() {
  return useApiMutation<Order, { orderId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.inTransit(variables.orderId),
    invalidateKeys: [["orders"]],
  });
}

interface DeliverPayload {
  orderId: string;
  deliveredQuantity: Record<string, number>;
  collectedEmpties?: Record<string, number>;
  payment?: { amount: number; method: string; receiptNumber?: string };
  otp?: string;
}

export function useDeliverOrderApi() {
  return useApiMutation<Order, DeliverPayload>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.deliver(variables.orderId),
    body: ({ orderId: _orderId, ...rest }) => rest,
    invalidateKeys: [["orders"], ["admin", "dashboard"]],
  });
}

export function useTaxInvoiceApi(orderId: string, enabled: boolean) {
  return useApiQuery<TaxInvoiceState>(["orders", "tax-invoice", orderId], API_URLS.orders.taxInvoice(orderId), {
    enabled,
  });
}

/** For an order completed before GST was set up. The others get theirs on completion. */
export function useIssueTaxInvoiceApi() {
  return useApiMutation<TaxInvoice, { orderId: string }>({
    method: "POST",
    url: (variables) => API_URLS.orders.taxInvoice(variables.orderId),
    invalidateKeys: [["orders", "tax-invoice"]],
  });
}

export function useVerifyAdminOrderApi() {
  return useApiMutation<OrderOrPending, { orderId: string; settlements?: OrderSettlement[] }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.verifyAdmin(variables.orderId),
    body: ({ settlements }) => ({ settlements }),
    // What was left to pay can go to the customer's udhar, so that is refreshed too.
    invalidateKeys: [["notifications"], ["orders"], ["admin"]],
  });
}

// Warehouse-manager witness record for how many cylinders were actually
// loaded for a pickup — see backend OrdersService.confirmPickup. Also
// manager-gated (confirmPickup permission), so it can defer too.
export function useConfirmPickupApi() {
  return useApiMutation<OrderOrPending, { orderId: string; confirmedQuantity?: Record<string, number> }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.confirmPickup(variables.orderId),
    body: ({ confirmedQuantity }) => ({ confirmedQuantity }),
    invalidateKeys: [["orders"]],
  });
}

// Delivery Pro delivery slots — confirms (both fields omitted) or adjusts
// (either passed) a customer's proposed window. Also manager-gated, so it
// can defer too. See backend OrdersService.confirmSlot.
export function useConfirmSlotApi() {
  return useApiMutation<OrderOrPending, { orderId: string; windowStart?: string; windowEnd?: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.orders.confirmSlot(variables.orderId),
    body: ({ windowStart, windowEnd }) => ({ windowStart, windowEnd }),
    invalidateKeys: [["notifications"], ["orders"]],
  });
}

export function useAgentActivityApi(
  agentId: string | undefined,
  filters: { from?: string; to?: string; page?: number; limit?: number } = {},
) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<OrderEvent & { order: { _id: string; status: string; totalAmount: number } }>>(
    ["admin", "agent-activity", agentId, JSON.stringify(filters)],
    `${API_URLS.orders.agentActivity(agentId ?? "")}${query}`,
    { enabled: !!agentId },
  );
}

export interface PaymentFilters {
  customerId?: string;
  method?: string;
  from?: string;
  to?: string;
  verified?: "verified" | "unverified" | "all";
  page?: number;
  limit?: number;
}

export function usePaymentsListApi(filters: PaymentFilters = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<PaymentRecord>>(
    ["orders", "payments", JSON.stringify(filters)],
    `${API_URLS.orders.payments()}${query}`,
  );
}

export function useAgentCashInHandApi(agentId: string | undefined) {
  return useApiQuery<{ cashInHand: number }>(
    ["admin", "agent-cash-in-hand", agentId],
    API_URLS.orders.agentCashInHand(agentId ?? ""),
    { enabled: !!agentId },
  );
}

export interface AgentCylinderStats {
  deliveredByType: Record<string, number>;
  collectedByType: Record<string, number>;
  overTime: { date: string; delivered: number; collected: number }[];
}

export function useAgentRatingsApi(agentId: string, filters: { from?: string; to?: string }) {
  return useApiQuery<AgentRatings>(
    ["admin", "agent-ratings", agentId, JSON.stringify(filters)],
    `${API_URLS.orders.agentRatings(agentId)}${buildQuery({ ...filters })}`,
  );
}

export function useAgentCylinderStatsApi(agentId: string | undefined, filters: { from?: string; to?: string } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<AgentCylinderStats>(
    ["admin", "agent-cylinder-stats", agentId, JSON.stringify(filters)],
    `${API_URLS.orders.agentCylinderStats(agentId ?? "")}${query}`,
    { enabled: !!agentId },
  );
}
