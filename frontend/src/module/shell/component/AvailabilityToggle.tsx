"use client";

import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useSetAvailabilityApi } from "@/hooks/api/delivery/useDeliveryLocationApi";

export function AvailabilityToggle() {
  const { t } = useTranslation();
  const { data: self } = useDeliverySelfApi();
  const setAvailability = useSetAvailabilityApi();
  const isAvailable = self?.isAvailable ?? true;

  return (
    <div className="hidden items-center gap-2 sm:flex">
      <Label htmlFor="availability-toggle" className="text-sm text-muted-foreground">
        {isAvailable ? t("Available") : t("On delivery")}
      </Label>
      <Switch
        id="availability-toggle"
        checked={isAvailable}
        disabled={setAvailability.isPending}
        onCheckedChange={(checked) =>
          setAvailability.mutate(
            { isAvailable: checked },
            { onSuccess: () => toast.success(checked ? t("You're now available.") : t("You're now off-duty.")) },
          )
        }
      />
    </div>
  );
}
