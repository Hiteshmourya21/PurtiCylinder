import { deliveredSoFar } from "@/module/orders/util/partialOrder";
import type { CylinderProblem, Order } from "@/types";

/** Delivered and not reported yet. The backend checks it again. */
export function canStillReport(order: Order, problems: CylinderProblem[]): Record<string, number> {
  const left = deliveredSoFar(order);
  for (const { status, cylinderType, quantity } of problems) {
    if (status !== "rejected") left[cylinderType] = (left[cylinderType] ?? 0) - quantity;
  }
  return Object.fromEntries(Object.entries(left).filter(([, qty]) => qty > 0));
}
