"use client";

import { MapPinned } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryNearbyOrdersApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { formatCylinderMap, refName } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";

export function DeliveryNearbyOrders() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useDeliveryNearbyOrdersApi();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Nearby Orders")}
        description={t("Unassigned orders near your current location, closest first.")}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title={t("No nearby orders")}
          description={t("There are no unassigned orders near you right now.")}
        />
      ) : (
        <div className="space-y-3">
          {data.map(({ order, distanceKm }) => (
            <Card key={order._id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">{refName(order.consumer)}</CardTitle>
                <OrderStatusBadge status={order.status} />
              </CardHeader>
              <CardContent className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{formatCylinderMap(order.originQuantity)}</span>
                <span>{distanceKm != null ? `${distanceKm.toFixed(1)} km` : t("Distance unknown")}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
