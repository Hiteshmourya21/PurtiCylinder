"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryPickupOrderApi, useDeliveryRequestExtraLoadApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, refName } from "@/utils/format";
import type { Order } from "@/types";

// One tap when the agency only allows exact loads. Otherwise a dialog, where
// "order only" is always available, even while a request is waiting.
export function StartPickupButton({ order, className }: { order: Order; className?: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const pickup = useDeliveryPickupOrderApi();
  const requestExtra = useDeliveryRequestExtraLoadApi();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();

  const mode = agencyConfig?.businessConfig.extraLoadMode ?? "off";
  const request = mode === "approval" ? order.extraLoad : null;
  const isBusy = pickup.isPending || requestExtra.isPending;
  const extraCount = totalCylinders(extra);

  function load(extraQuantity?: Record<string, number>) {
    pickup.mutate(
      { orderId: order._id, extraQuantity },
      {
        onSuccess: () => {
          toast.success(t("Marked as picked up."));
          setOpen(false);
        },
      },
    );
  }

  function askForExtra() {
    requestExtra.mutate(
      { orderId: order._id, quantity: extra, note: note.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(t("Request sent to your agency."));
          setOpen(false);
        },
      },
    );
  }

  if (mode === "off") {
    return (
      <Button className={className} disabled={isBusy || !agencyConfig} onClick={() => load()}>
        {t("Start Pickup")}
      </Button>
    );
  }

  const showForm = !request || request.status === "rejected";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // The agency may have answered since this list was loaded.
        if (next) queryClient.invalidateQueries({ queryKey: ["delivery", "orders"] });
      }}
    >
      <DialogTrigger asChild>
        <Button className={className}>{request?.status === "pending" ? t("Waiting for approval") : t("Start Pickup")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Load your truck")}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-between gap-4 rounded-md border p-3 text-sm">
          <span className="text-muted-foreground">
            {t("This order")} · {refName(order.sourceWarehouse)}
          </span>
          <span className="font-semibold">{formatCylinderMap(order.originQuantity)}</span>
        </div>

        {request?.status === "pending" && (
          <p className="text-sm">
            {t("You asked for {{quantity}} extra. You can wait, or load only the order now.", {
              quantity: formatCylinderMap(request.quantity),
            })}
          </p>
        )}
        {request?.status === "approved" && (
          <p className="text-sm">
            {t("Approved: you can load {{quantity}} extra.", { quantity: formatCylinderMap(request.quantity) })}
          </p>
        )}
        {request?.status === "rejected" && (
          <p className="text-sm text-destructive">{t("Your last request for extra cylinders was not approved.")}</p>
        )}

        {showForm && (
          <>
            <div className="space-y-1.5">
              <Label>{t("Extra cylinders (optional)")}</Label>
              <CylinderQuantityFields
                cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
                values={extra}
                onChange={setExtra}
              />
              <p className="text-xs text-muted-foreground">
                {t("Extra cylinders stay in your truck stock. They are not added to this customer's bill.")}
              </p>
            </div>
            {mode === "approval" && extraCount > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="extra-note">{t("Why do you need them? (optional)")}</Label>
                <Textarea
                  id="extra-note"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-16"
                />
              </div>
            )}
          </>
        )}

        <DialogFooter>
          {(extraCount > 0 || !showForm) && (
            <Button variant="outline" disabled={isBusy} onClick={() => load()}>
              {t("Load order only")}
            </Button>
          )}
          {request?.status === "approved" && (
            <Button disabled={isBusy} onClick={() => load(request.quantity)}>
              {t("Load with extra")}
            </Button>
          )}
          {showForm &&
            (extraCount === 0 ? (
              <Button disabled={isBusy} onClick={() => load()}>
                {t("Load order")}
              </Button>
            ) : mode === "approval" ? (
              <Button disabled={isBusy} onClick={askForExtra}>
                {t("Ask for approval")}
              </Button>
            ) : (
              <Button disabled={isBusy} onClick={() => load(extra)}>
                {t("Load with extra")}
              </Button>
            ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
