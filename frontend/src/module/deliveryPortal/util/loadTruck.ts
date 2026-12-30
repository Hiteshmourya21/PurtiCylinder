import type { Order } from "@/types";
import { refId } from "@/utils/format";
import { isOnTruck, spareFilled } from "./agentRun";

type Quantity = Record<string, number>;

export interface GodownLoad {
  warehouseId: string;
  /** Not loaded yet. The agent chooses which to take. */
  assigned: Order[];
  /** Loaded, and the truck may still be short for them. */
  loaded: Order[];
}

export function sumQuantities(orders: Pick<Order, "quantity">[]): Quantity {
  const total: Quantity = {};
  for (const { quantity } of orders) {
    for (const [type, qty] of Object.entries(quantity)) if (qty > 0) total[type] = (total[type] ?? 0) + qty;
  }
  return total;
}

export function groupByGodown(myOrders: Order[]): GodownLoad[] {
  const godowns = new Map<string, GodownLoad>();
  for (const order of myOrders) {
    const isAssigned = order.status === "assigned";
    if (!isAssigned && !isOnTruck(order)) continue;
    const warehouseId = refId(order.sourceWarehouse) ?? "";
    const godown = godowns.get(warehouseId) ?? {
      warehouseId,
      assigned: [],
      loaded: [],
    };
    (isAssigned ? godown.assigned : godown.loaded).push(order);
    godowns.set(warehouseId, godown);
  }
  return [...godowns.values()];
}

/**
 * What these orders need from their godown. The truck first serves the loaded
 * orders of other godowns. The same rule as the backend's loadTruck.
 */
export function planLoad(godown: GodownLoad, chosen: Order[], filled: Quantity, myOrders: Order[]) {
  const needed = sumQuantities([...chosen, ...godown.loaded]);
  const elsewhere = myOrders.filter((order) => refId(order.sourceWarehouse) !== godown.warehouseId);
  const onTruck = spareFilled(filled, elsewhere);
  const missing = Object.fromEntries(
    Object.entries(needed).map(([type, qty]) => [type, Math.max(0, qty - (onTruck[type] ?? 0))]),
  );
  return { needed, onTruck, missing };
}
