"use client";

import { toast } from "sonner";
import { Navigation } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryLocationSharing } from "@/hooks/utilities/useDeliveryLocationSharing";

export function LocationSharingToggle({ hasLiveTracking = false }: { hasLiveTracking?: boolean }) {
  const { t } = useTranslation();
  const { enabled, setEnabled } = useDeliveryLocationSharing(hasLiveTracking);

  // Live Tracking is a paid add-on, not a base plan feature — hide the
  // toggle entirely rather than showing one that always errors.
  if (!hasLiveTracking) return null;

  return (
    <div className="hidden items-center gap-2 sm:flex">
      <Navigation className="h-4 w-4 text-muted-foreground" />
      <Label htmlFor="location-sharing-toggle" className="text-sm text-muted-foreground">
        {enabled ? t("Sharing location") : t("Location off")}
      </Label>
      <Switch
        id="location-sharing-toggle"
        checked={enabled}
        onCheckedChange={(checked) => {
          setEnabled(checked);
          if (checked) toast.success(t("Sharing your live location now."));
        }}
      />
    </div>
  );
}
