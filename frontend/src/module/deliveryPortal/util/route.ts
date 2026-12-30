import type { GeoPoint, NearbyOrder, Order } from "@/types";
import { distanceKm } from "@/utils/geo";
import { refField } from "@/utils/format";
import { isBeingDelivered, isOnHold, isWaitingForAgency } from "./agentRun";

export interface Stop {
  order: Order;
  /** From where the agent is, or from the stop before. Null when a place isn't known. */
  km: number | null;
  isFromStopBefore: boolean;
}

/**
 * The agent's stops in the order to make them: the delivery that is out, then
 * the agent's own order, then loaded orders, then the ones still in the godown.
 * Within the last two, always the stop nearest to the one before it, or the
 * oldest order when no place is known (`nearby` needs Delivery Pro). Orders the
 * agent may not go to yet come last.
 */
export function planRoute(myOrders: Order[], nearby: NearbyOrder[] = [], ownOrder: string[] = []): Stop[] {
  const places = new Map(
    nearby.map((item) => [
      item.order._id,
      { location: refField<GeoPoint>(item.order.consumer, "location"), kmFromAgent: item.distanceKm },
    ]),
  );
  const stops: Stop[] = [];
  let lastPlace: GeoPoint | null = null;

  const kmTo = (order: Order): number | null => {
    const place = places.get(order._id);
    if (!place?.location) return null;
    return lastPlace ? distanceKm(lastPlace, place.location) : place.kmFromAgent;
  };
  const visit = (order: Order) => {
    stops.push({ order, km: kmTo(order), isFromStopBefore: lastPlace !== null });
    lastPlace = places.get(order._id)?.location ?? lastPlace;
  };
  const visitNearestFirst = (orders: Order[]) => {
    const left = [...orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    while (left.length > 0) {
      const distances = left.map((order) => kmTo(order) ?? Infinity);
      const [nearest] = left.splice(distances.indexOf(Math.min(...distances)), 1);
      visit(nearest);
    }
  };

  const open = myOrders.filter(
    (order) => isBeingDelivered(order) || order.status === "pickedup" || order.status === "assigned",
  );
  const waiting = open.filter((order) => !isBeingDelivered(order) && !isWaitingForAgency(order) && !isOnHold(order));
  const placed = ownOrder.flatMap((id) => waiting.find((order) => order._id === id) ?? []);
  const rest = waiting.filter((order) => !ownOrder.includes(order._id));

  open.filter(isBeingDelivered).forEach(visit);
  placed.forEach(visit);
  visitNearestFirst(rest.filter((order) => order.status === "pickedup"));
  visitNearestFirst(rest.filter((order) => order.status === "assigned"));
  open.filter(isOnHold).forEach(visit);
  return stops;
}
