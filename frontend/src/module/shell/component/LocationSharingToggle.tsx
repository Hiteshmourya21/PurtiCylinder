"use client";

import { toast } from "sonner";
import { Navigation } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryLocationSharing } from "@/hooks/utilities/useDeliveryLocationSharing";

export function LocationSharingToggle({
  hasLiveTracking = false,
  hasDeliveryPro = false,
}: {
  hasLiveTracking?: boolean;
  hasDeliveryPro?: boolean;
}) {
  const { t } = useTranslation();
  const allowed = hasLiveTracking || hasDeliveryPro;
  const { enabled, setEnabled } = useDeliveryLocationSharing(allowed, hasDeliveryPro);

  // Neither add-on is on — hide entirely rather than showing a control that
  // always errors.
  if (!allowed) return null;

  return (
    <div className="flex items-center gap-2">
      <Navigation className={cn("h-4 w-4", enabled ? "text-good" : "text-muted-foreground")} />
      {hasDeliveryPro ? (
        // Delivery Pro: sharing is mandatory (see useDeliveryLocationSharing)
        // — status only, no way to switch it off from here.
        <Badge variant={enabled ? "default" : "secondary"} className="text-xs max-sm:sr-only">
          {enabled ? t("Sharing location") : t("Location off")}
        </Badge>
      ) : (
        <>
          <Label htmlFor="location-sharing-toggle" className="text-sm text-muted-foreground max-sm:sr-only">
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
        </>
      )}
    </div>
  );
}
