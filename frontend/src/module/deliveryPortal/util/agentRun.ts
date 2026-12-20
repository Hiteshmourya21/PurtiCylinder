import type { NearbyOrder, Order } from "@/types";

const AT_THE_DOOR = ["in-transit", "partial-delivery"];
const ORDER_OF_WORK = ["in-transit", "partial-delivery", "pickedup", "assigned"];

/** The agent is delivering it now, and still has something to hand over. */
export function isBeingDelivered(order: Order): boolean {
  return AT_THE_DOOR.includes(order.status) && !order.restNotNeeded;
}

/** Nothing left for the agent to do, though the agency may still have to close it. */
export function isDoneForAgent(order: Order): boolean {
  return order.status === "delivered" || order.status === "completed" || isWaitingForAgency(order);
}

export function isWaitingForAgency(order: Order): boolean {
  return order.status === "partial-delivery" && !!order.restNotNeeded;
}

/** Only one delivery can be out at a time. */
export function hasOtherDelivery(order: Order, myOrders: Order[]): boolean {
  return myOrders.some((other) => other._id !== order._id && isBeingDelivered(other));
}

/**
 * What to do first: the delivery that is out, then loaded orders, then the ones
 * still in the godown. Distance only breaks ties, and is missing without
 * Delivery Pro or a known location.
 */
export function sortStops(myOrders: Order[], nearby: NearbyOrder[] = []) {
  const distance = new Map(nearby.map((item) => [item.order._id, item.distanceKm]));
  return myOrders
    .filter((order) => ORDER_OF_WORK.includes(order.status) && !isWaitingForAgency(order))
    .map((order) => ({ order, distanceKm: distance.get(order._id) ?? null }))
    .sort(
      (a, b) =>
        ORDER_OF_WORK.indexOf(a.order.status) - ORDER_OF_WORK.indexOf(b.order.status) ||
        (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
        a.order.createdAt.localeCompare(b.order.createdAt),
    );
}

/** Filled cylinders on the truck that no loaded order needs. */
export function spareFilled(filled: Record<string, number>, myOrders: Order[]): Record<string, number> {
  const loaded = myOrders.filter((order) => order.status === "pickedup" || isBeingDelivered(order));
  return Object.fromEntries(
    Object.entries(filled).map(([type, qty]) => [
      type,
      Math.max(0, qty - loaded.reduce((sum, order) => sum + (order.quantity[type] ?? 0), 0)),
    ]),
  );
}

// The order's flat amountRemaining doesn't know which cylinders are being
// handed over on THIS visit — a partial delivery should suggest a payment
// scaled to what's actually being delivered now, not the whole order's
// remaining balance. Falls back to the flat amount on orders placed before
// unitPrices existed.
export function suggestAmount(order: Order, deliveredQuantity: Record<string, number>): number {
  const hasUnitPrices = order.unitPrices && Object.keys(order.unitPrices).length > 0;
  if (!hasUnitPrices) return order.amountRemaining;
  const value = Object.entries(deliveredQuantity).reduce(
    (sum, [type, qty]) => sum + (order.unitPrices[type] ?? 0) * qty,
    0,
  );
  return Math.min(order.amountRemaining, value);
}
