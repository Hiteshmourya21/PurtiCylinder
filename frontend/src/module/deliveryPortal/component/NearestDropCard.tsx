"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { NavigateButton } from "@/components/NavigateButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryActiveByProximityApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { refName, refField } from "@/utils/format";
import { logNavigationStarted } from "@/utils/activityEventBatcher";
import type { GeoPoint } from "@/types";

// Delivery Pro §3 — "nearest drop": ranks the agent's OWN already-assigned
// deliveries by straight-line distance from their current location, purely
// as a proximity indicator (never a road route — Google Maps, via
// NavigateButton, owns the actual route once a drop is picked). The agent
// can take the top suggestion or just pick a different one from the list —
// nothing here is automatic.
export function NearestDropCard() {
  const { t } = useTranslation();
  const { data, isLoading } = useDeliveryActiveByProximityApi();

  if (isLoading) return <Skeleton className="h-24 w-full" />;
  if (!data || data.length === 0) return null;

  const [nearest, ...rest] = data;
  const nearestDestination = refField<GeoPoint>(nearest.order.consumer, "location");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Nearest Drop")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-md border border-primary/40 bg-primary/5 p-2.5 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium">{refName(nearest.order.consumer)}</p>
            <p className="text-xs text-muted-foreground">
              {nearest.distanceKm != null
                ? t("{{km}} km away", { km: nearest.distanceKm.toFixed(1) })
                : t("Distance unknown")}
            </p>
          </div>
          <NavigateButton
            destination={nearestDestination}
            variant="default"
            size="sm"
            onNavigate={() => logNavigationStarted(nearest.order._id)}
          />
        </div>

        {rest.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {rest.map(({ order, distanceKm }) => (
              <div key={order._id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{refName(order.consumer)}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {distanceKm != null ? `${distanceKm.toFixed(1)} km` : t("Distance unknown")}
                  </span>
                  <NavigateButton
                    destination={refField<GeoPoint>(order.consumer, "location")}
                    variant="ghost"
                    iconOnly
                    onNavigate={() => logNavigationStarted(order._id)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
