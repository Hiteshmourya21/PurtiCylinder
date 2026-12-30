import { deliveredSoFar, unitPriceOf } from "@/module/orders/util/partialOrder";
import type { Order } from "@/types";
import { toPaisa } from "@/utils/paymentSplit";

const AT_THE_DOOR = ["in-transit", "partial-delivery"];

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

/** Nobody took it at the door. The agency decides before the agent may go again. */
export function isOnHold(order: Order): boolean {
  return order.status === "pickedup" && !!order.failedVisit?.waiting;
}

/** Only one delivery can be out at a time. */
export function hasOtherDelivery(order: Order, myOrders: Order[]): boolean {
  return myOrders.some((other) => other._id !== order._id && isBeingDelivered(other));
}

/** Its cylinders should be on the truck. */
export function isOnTruck(order: Order): boolean {
  return order.status === "pickedup" || isBeingDelivered(order);
}

/** Filled cylinders on the truck that no loaded order needs. */
export function spareFilled(filled: Record<string, number>, myOrders: Order[]): Record<string, number> {
  const loaded = myOrders.filter(isOnTruck);
  return Object.fromEntries(
    Object.entries(filled).map(([type, qty]) => [
      type,
      Math.max(0, qty - loaded.reduce((sum, order) => sum + (order.quantity[type] ?? 0), 0)),
    ]),
  );
}

/** What the order still needs and the truck does not have for it, by size. */
export function shortOf(order: Order, filled: Record<string, number>, myOrders: Order[]): Record<string, number> {
  const free = spareFilled(filled, myOrders.filter((other) => other._id !== order._id));
  return Object.fromEntries(
    Object.entries(order.quantity)
      .map(([type, qty]) => [type, qty - (free[type] ?? 0)] as const)
      .filter(([, missing]) => missing > 0),
  );
}

/**
 * What this visit should bring in: everything handed over so far, less what is
 * already paid. Money paid ahead on an earlier visit counts, so it can be 0.
 * The whole remaining amount when an older order has no prices.
 */
export function dueThisVisit(order: Order, deliveredNow: Record<string, number>): number {
  const given = deliveredSoFar(order);
  let bill = 0;
  for (const type of Object.keys(order.originQuantity)) {
    const qty = (given[type] ?? 0) + (deliveredNow[type] ?? 0);
    if (qty <= 0) continue;
    const price = unitPriceOf(order, type);
    if (price === null) return order.amountRemaining;
    bill += price * qty;
  }
  return toPaisa(Math.min(order.amountRemaining, Math.max(0, bill - order.amountCollected)));
}

/**
 * The order as it becomes when the customer takes more than was left to
 * deliver: the extra goes on the bill, at the quoted price. The backend's
 * addExtra does the same sums.
 */
export function withExtra(order: Order, deliveredNow: Record<string, number>): { billed: Order; extraCount: number } {
  const quantity = { ...order.quantity };
  const originQuantity = { ...order.originQuantity };
  let extraCount = 0;
  let extraAmount = 0;
  for (const [type, given] of Object.entries(deliveredNow)) {
    const extra = given - (order.quantity[type] ?? 0);
    if (extra <= 0) continue;
    extraCount += extra;
    extraAmount += extra * (unitPriceOf(order, type) ?? 0);
    quantity[type] = given;
    originQuantity[type] = (originQuantity[type] ?? 0) + extra;
  }
  if (extraCount === 0) return { billed: order, extraCount };
  return {
    extraCount,
    billed: {
      ...order,
      quantity,
      originQuantity,
      totalAmount: toPaisa(order.totalAmount + extraAmount),
      amountRemaining: toPaisa(order.amountRemaining + extraAmount),
    },
  };
}
