import type { ClosedShortReason, Order } from "@/types";

type QuantityFields = Pick<Order, "originQuantity" | "quantity">;

export function deliveredSoFar(order: QuantityFields): Record<string, number> {
  return Object.fromEntries(
    Object.entries(order.originQuantity)
      .map(([type, ordered]) => [type, ordered - (order.quantity[type] ?? 0)] as const)
      .filter(([, qty]) => qty > 0),
  );
}

export function stillToDeliver(order: QuantityFields): Record<string, number> {
  return Object.fromEntries(Object.entries(order.quantity).filter(([, qty]) => qty > 0));
}

export function totalCylinders(quantity: Record<string, number>): number {
  return Object.values(quantity).reduce((sum, qty) => sum + qty, 0);
}

/** Part of it was handed over, so it can be completed short but not cancelled. */
export function canCompletePartial(order: Order): boolean {
  const isOpen = ["assigned", "pickedup", "in-transit", "partial-delivery"].includes(order.status);
  return isOpen && totalCylinders(deliveredSoFar(order)) > 0;
}

const LOADED = ["pickedup", "in-transit", "partial-delivery"];

/** Its cylinders are, or were, on the agent's truck. */
export const isLoadedOrder = (order: Order) => LOADED.includes(order.status);

export function canReassign(order: Order): boolean {
  return order.status === "assigned" || (isLoadedOrder(order) && !order.restNotNeeded);
}

export function canCancelOrder(order: Order): boolean {
  return !["delivered", "completed", "cancelled"].includes(order.status) && !canCompletePartial(order);
}

/** Null when an older order has no price per cylinder and more than one size. Same rule as the backend. */
export function unitPriceOf(order: Order, type: string): number | null {
  const orderedTypes = Object.entries(order.originQuantity).filter(([, qty]) => qty > 0);
  return order.unitPrices?.[type] ?? (orderedTypes.length === 1 ? order.totalAmount / orderedTypes[0][1] : null);
}

/**
 * Preview of what the backend's completePartial will bill. Null when an older
 * order has no price per cylinder and more than one size, because the backend
 * refuses those too.
 */
export function previewPartialBill(order: Order) {
  let total = 0;
  for (const [type, qty] of Object.entries(deliveredSoFar(order))) {
    const price = unitPriceOf(order, type);
    if (price == null) return null;
    total += price * qty;
  }
  const collected = Math.min(order.amountCollected, total);
  return {
    total,
    creditBack: order.amountCollected - collected + order.pendingRepaymentAmount,
    stillDue: total - collected,
  };
}

export const CLOSED_SHORT_REASON_LABELS: Record<ClosedShortReason, string> = {
  customer_does_not_need: "Customer does not need the rest",
  not_enough_stock: "Not enough stock",
  customer_will_reorder: "Customer will order again later",
  wrong_quantity: "Wrong quantity was ordered",
};
