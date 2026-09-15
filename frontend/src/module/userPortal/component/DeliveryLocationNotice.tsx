"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocationPickerMap } from "@/components/LocationPickerMap";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserUpdateSelfApi } from "@/hooks/api/users/useUserSelfApi";
import type { GeoPoint } from "@/types";

// Delivery is only as accurate as this saved point (OrdersService.
// getTracking()'s `destination`, and Delivery Pro's assisted-assignment/
// nearest-drop features, all read User.location directly) — a customer
// ordering from somewhere other than their registered address (a
// restaurant, a friend's place) needs an explicit, low-friction way to
// update it right where they place the order. Expands to a map picker
// (tap/drag a pin, or "use my location") rather than only a one-shot GPS
// button — this is a set-once destination, not continuous sharing.
export function DeliveryLocationNotice({ location }: { location?: GeoPoint | null }) {
  const { t } = useTranslation();
  const updateSelf = useUserUpdateSelfApi();
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState<GeoPoint | null>(location ?? null);

  function handleSave() {
    if (!draft) return;
    updateSelf.mutate(
      { location: draft },
      { onSuccess: () => { toast.success(t("Delivery location updated.")); setExpanded(false); } },
    );
  }

  return (
    <div className="rounded-md border border-dashed p-3 text-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            {location
              ? t(
                  "Ordering from somewhere other than your saved address (a restaurant, a friend's place)? Update your location for accurate delivery.",
                )
              : t("No delivery location saved yet. Add one so your agent can find you accurately.")}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setExpanded((v) => !v)}>
          {expanded ? t("Close") : t("Update my location")}
        </Button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 border-t pt-3">
          <LocationPickerMap value={draft} onChange={setDraft} />
          <Button
            type="button"
            size="sm"
            className="w-full"
            disabled={!draft || updateSelf.isPending}
            onClick={handleSave}
          >
            {t("Save location")}
          </Button>
        </div>
      )}
    </div>
  );
}
