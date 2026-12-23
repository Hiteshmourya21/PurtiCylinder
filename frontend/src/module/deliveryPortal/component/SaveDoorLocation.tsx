"use client";

import { MapPinPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSaveDoorLocationApi } from "@/hooks/api/users/useCustomerLocationApi";
import { useExactLocation } from "@/hooks/utilities/useExactLocation";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** For a customer without a saved place. The parent decides when the agent is at the door. */
export function SaveDoorLocation({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { locate, isLocating, error } = useExactLocation();
  const save = useSaveDoorLocationApi();

  if (save.isSuccess) return null;
  const busy = isLocating || save.isPending;
  return (
    <div className="space-y-2.5 rounded-xl border bg-card p-3">
      <p>{t("This customer has no place on the map. Are you at their door now?")}</p>
      <Button
        variant="outline"
        className="h-12 w-full text-base"
        disabled={busy}
        onClick={() =>
          locate((point) =>
            save.mutate(
              { orderId, ...point },
              { onSuccess: () => toast.success(t("Place saved. Next time you can navigate here.")) },
            ),
          )
        }
      >
        <MapPinPlus className="mr-1 h-5 w-5" /> {busy ? t("Finding this place...") : t("Yes, save this place")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
