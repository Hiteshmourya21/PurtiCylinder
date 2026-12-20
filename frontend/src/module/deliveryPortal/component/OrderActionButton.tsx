"use client";

import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryInTransitOrderApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import type { Order } from "@/types";
import { hasOtherDelivery, isBeingDelivered, isWaitingForAgency } from "../util/agentRun";
import { StartPickupButton } from "./StartPickupButton";

// The one thing the agent can do next with an order: load, start, deliver.
export function OrderActionButton({ order, myOrders }: { order: Order; myOrders: Order[] }) {
  const { t } = useTranslation();
  const inTransit = useDeliveryInTransitOrderApi();

  if (order.status === "assigned") return <StartPickupButton order={order} className="h-12 w-full text-base" />;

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
      </div>
    );
  }

  if (isBeingDelivered(order)) {
    return (
      <Button asChild className="h-12 w-full text-base">
        <Link href={`/delivery/orders/${order._id}/deliver`}>
          {order.status === "partial-delivery" ? t("Deliver the rest") : t("Complete Delivery")}
        </Link>
      </Button>
    );
  }

  const message = isWaitingForAgency(order)
    ? "The customer does not need the rest. Waiting for your agency to complete this order."
    : order.status === "delivered"
      ? "Delivered — waiting on customer and admin verification."
      : order.status === "completed"
        ? "This order is fully completed."
        : null;
  return message && <p className="rounded-lg bg-muted p-3 text-sm">{t(message)}</p>;
}
