"use client";

import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useSetAvailabilityApi } from "@/hooks/api/delivery/useDeliveryLocationApi";

// Phones only: wider screens have the same switch in the top bar.
export function DutyCard() {
  const { t } = useTranslation();
  const { data: self } = useDeliverySelfApi();
  const setAvailability = useSetAvailabilityApi();
  const isAvailable = self?.isAvailable ?? true;

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4 sm:hidden">
      <label htmlFor="duty-switch" className="min-w-0 flex-1">
        <span className="block font-semibold">{isAvailable ? t("You are available") : t("You are off duty")}</span>
        <span className="block text-sm text-muted-foreground">
          {isAvailable ? t("Your agency can give you orders.") : t("Switch on to get new orders.")}
        </span>
      </label>
      <Switch
        id="duty-switch"
        checked={isAvailable}
        disabled={!self || setAvailability.isPending}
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
