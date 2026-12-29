"use client";

import { MapPinned } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryNearbyOrdersApi, useDeliveryTakeOrderApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { formatCylinderMap, formatDateTime, refField, refName } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";

export function DeliveryNearbyOrders() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useDeliveryNearbyOrdersApi();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const canTake = agencyConfig?.businessConfig.agentsCanTakeOrders ?? false;
  // Without one of these add-ons there are no distances, and the server lists the newest first.
  const hasDistances =
    !agencyConfig || Boolean(agencyConfig.features.liveTracking || agencyConfig.features.deliveryPro);
  const takeOrder = useDeliveryTakeOrderApi();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Nearby Orders")}
        description={
          hasDistances
            ? t("Unassigned orders near your current location, closest first.")
            : t("Orders that no agent has yet, newest first.")
        }
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title={t("No nearby orders")}
          description={
            hasDistances
              ? t("There are no unassigned orders near you right now.")
              : t("Every order already has an agent.")
          }
        />
      ) : (
        <div className="space-y-3">
          {data.map(({ order, distanceKm }) => (
            <Card key={order._id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">{refName(order.consumer)}</CardTitle>
                <OrderStatusBadge status={order.status} />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                  <span>{formatCylinderMap(order.originQuantity)}</span>
                  <span>
                    {!hasDistances
                      ? formatDateTime(order.createdAt)
                      : distanceKm != null
                        ? `${distanceKm.toFixed(1)} km`
                        : t("Distance unknown")}
                  </span>
                </div>
                {canTake && (
                  <>
                    <p className="text-sm break-words empty:hidden">{refField<string>(order.consumer, "address")}</p>
                    <Button
                      className="h-12 w-full text-base"
                      disabled={takeOrder.isPending}
                      onClick={() =>
                        takeOrder.mutate(
                          { orderId: order._id },
                          {
                            onSuccess: () => toast.success(t("This order is yours. It is in My Deliveries.")),
                            // Usually another agent was faster: show what is still free.
                            onError: () => refetch(),
                          },
                        )
                      }
                    >
                      {t("Take this order")}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
