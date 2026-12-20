"use client";

import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { MapMarker } from "@/module/deliveryTracking/component/AgentsMapInner";
import { CallButton } from "@/components/CallButton";
import { formatRelativeTime } from "@/utils/format";
import type { OrderTracking } from "@/types";

const AgentsMapInner = dynamic(
  () => import("@/module/deliveryTracking/component/AgentsMapInner").then((m) => m.AgentsMapInner),
  { ssr: false, loading: () => <Skeleton className="h-full w-full" /> },
);

// Who is bringing the order and, with the Live Tracking add-on, where they were
// last seen next to where the order is going.
export function DeliveryMapCard({ tracking, showMap }: { tracking: OrderTracking; showMap: boolean }) {
  const { t } = useTranslation();
  if (!tracking.agent) return null;
  const { name, phone } = tracking.agent;
  const location = showMap ? tracking.agent.location : null;

  const markers: MapMarker[] = [];
  if (location) {
    markers.push({ id: "agent", lat: location.lat, lng: location.lng, kind: "agent", selected: false, popup: name });
  }
  if (tracking.destination) {
    markers.push({ id: "destination", ...tracking.destination, kind: "active-destination", popup: t("Delivery address") });
  }

  return (
    <Card className={location ? "pb-0" : undefined}>
      <CardHeader className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>{t("Delivery agent")}</CardTitle>
          <p className="text-sm">{name}</p>
          {showMap && (
            <p className="text-sm text-muted-foreground">
              {location
                ? t("Location updated {{time}}", { time: formatRelativeTime(location.updatedAt) })
                : t("Location not shared yet.")}
            </p>
          )}
        </div>
        {phone && <CallButton phone={phone} />}
      </CardHeader>
      {location && (
        // `isolate` keeps Leaflet's own z-indexes below dialogs and the top bar.
        <CardContent className="isolate h-64 px-0">
          <AgentsMapInner markers={markers} />
        </CardContent>
      )}
    </Card>
  );
}
