import type { Order } from "@/types";

const PROGRESS: Partial<Record<Order["status"], number>> = {
  pending: 1,
  assigned: 2,
  pickedup: 3,
  "in-transit": 4,
  "partial-delivery": 4,
};

/**
 * The one order the customer most likely opened the app for: a delivery they
 * still have to confirm, otherwise the one closest to their door.
 */
export function currentOrder(orders: Order[]): Order | undefined {
  const toConfirm = orders.find((order) => order.status === "delivered" && !order.customerVerifiedAt);
  if (toConfirm) return toConfirm;
  return orders
    .filter((order) => PROGRESS[order.status])
    .sort((a, b) => (PROGRESS[b.status] ?? 0) - (PROGRESS[a.status] ?? 0))[0];
}

/** What the customer ordered last, without sizes the agency no longer sells. Expects the newest order first. */
export function lastOrderQuantity(orders: Order[], cylinderTypes: string[]): Record<string, number> {
  const last = orders.find((order) => order.status !== "cancelled");
  return Object.fromEntries(
    Object.entries(last?.originQuantity ?? {}).filter(([type, qty]) => qty > 0 && cylinderTypes.includes(type)),
  );
}

export interface DeliveryWindow {
  label: string;
  start: Date;
  end: Date;
}

/** Ready-made delivery windows, leaving out any that has already started. */
export function suggestedWindows(now: Date): DeliveryWindow[] {
  const at = (days: number, hour: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour);
  return [
    { label: "Today, 4 pm to 6 pm", start: at(0, 16), end: at(0, 18) },
    { label: "Tomorrow, 9 am to 12 pm", start: at(1, 9), end: at(1, 12) },
    { label: "Tomorrow, 4 pm to 6 pm", start: at(1, 16), end: at(1, 18) },
  ].filter((window) => window.start > now);
}
