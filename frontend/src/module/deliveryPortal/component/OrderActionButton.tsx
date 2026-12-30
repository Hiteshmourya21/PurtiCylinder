"use client";

import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryInTransitOrderApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import type { Order } from "@/types";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { hasOtherDelivery, isBeingDelivered, isOnHold, isOnTruck, isWaitingForAgency, shortOf } from "../util/agentRun";
import { CompleteMyOrder } from "./CompleteMyOrder";
import { LoadMoreButton } from "./LoadMoreButton";
import { StartPickupButton } from "./StartPickupButton";
import { VisitFailedDialog } from "./VisitFailedDialog";

// The one thing the agent can do next with an order: load, start, deliver.
export function OrderActionButton({ order, myOrders }: { order: Order; myOrders: Order[] }) {
  const { t } = useTranslation();
  const inTransit = useDeliveryInTransitOrderApi();
  const { data: self } = useDeliverySelfApi();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const filled = self?.filledInventory ?? {};
  // The truck is one shared stock: while it can fill this order, a shortage
  // for a later one belongs to the "Load truck" card.
  const missing =
    self && isOnTruck(order)
      ? Object.fromEntries(
          Object.entries(shortOf(order, filled, myOrders)).filter(([type]) => (filled[type] ?? 0) < order.quantity[type]),
        )
      : {};
  const loadMore = totalCylinders(missing) > 0 && <LoadMoreButton order={order} missing={missing} />;

  if (order.status === "assigned") return <StartPickupButton order={order} myOrders={myOrders} className="h-12 w-full text-base" />;

  if (isOnHold(order)) {
    return (
      <p className="rounded-lg bg-muted p-3 text-sm">
        {t("Could not deliver. Your agency decides what happens next. Keep the cylinders on your truck.")}
      </p>
    );
  }

  if (order.status === "pickedup") {
    const blocked = hasOtherDelivery(order, myOrders);
    return (
      <div className="space-y-2">
        <Button
          className="h-12 w-full text-base"
          disabled={inTransit.isPending || blocked}
          onClick={() =>
            inTransit.mutate(
              { orderId: order._id },
              { onSuccess: () => toast.success(t("Marked as out for delivery.")) },
            )
          }
        >
          {t("Start Delivery")}
        </Button>
        {blocked && (
          <p className="text-center text-sm text-muted-foreground">
            {t("Finish your current delivery before starting another.")}
          </p>
        )}
        {loadMore}
      </div>
    );
  }

  if (isBeingDelivered(order)) {
    return (
      <div className="space-y-2">
        <Button asChild className="h-12 w-full text-base">
          <Link href={`/delivery/orders/${order._id}/deliver`}>
            {order.status === "partial-delivery" ? t("Deliver the rest") : t("Complete Delivery")}
          </Link>
        </Button>
        {loadMore}
        <CompleteMyOrder order={order} />
        <VisitFailedDialog order={order} />
      </div>
    );
  }

  const canComplete = (agencyConfig?.businessConfig.agentCompleteMode ?? "off") !== "off";
  if (canComplete && (order.status === "delivered" || isWaitingForAgency(order))) return <CompleteMyOrder order={order} />;

  const message = isWaitingForAgency(order)
    ? "The customer does not need the rest. Waiting for your agency to complete this order."
    : order.status === "delivered"
      ? "Delivered — waiting on customer and admin verification."
      : order.status === "completed"
        ? "This order is fully completed."
        : null;
  return message && <p className="rounded-lg bg-muted p-3 text-sm">{t(message)}</p>;
}
