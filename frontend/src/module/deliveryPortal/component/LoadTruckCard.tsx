"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { QuantityStepper } from "@/components/QuantityStepper";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryLoadTruckApi, useDeliveryRequestExtraLoadApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryWarehousesListApi } from "@/hooks/api/warehouses/useDeliveryWarehousesApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import type { Order } from "@/types";
import { formatCylinderMap, refName } from "@/utils/format";
import { groupByGodown, planLoad, sumQuantities, type GodownLoad } from "../util/loadTruck";

const positive = (quantity: Record<string, number>) =>
  Object.fromEntries(Object.entries(quantity).filter(([, qty]) => qty > 0));

/** One trip to the godown for all orders. A single order has its own button already. */
export function LoadTruckCard({ myOrders }: { myOrders: Order[] }) {
  const { t } = useTranslation();
  const { data: self } = useDeliverySelfApi();
  // The order list holds only the godown's id.
  const { data: warehouses } = useDeliveryWarehousesListApi();
  if (!self) return null;

  const filled = self.filledInventory ?? {};
  const rows = groupByGodown(myOrders)
    .map((godown) => ({ godown, plan: planLoad(godown, godown.assigned, filled, myOrders) }))
    .filter(
      ({ godown, plan }) =>
        godown.assigned.length > 1 ||
        (totalCylinders(plan.missing) > 0 && godown.assigned.length + godown.loaded.length > 1),
    );
  if (rows.length === 0) return null;

  return (
    <Card>
      <CardContent className="divide-y">
        {rows.map(({ godown, plan }) => {
          const missing = positive(plan.missing);
          const name = warehouses?.find((warehouse) => warehouse._id === godown.warehouseId)?.name;
          const count = godown.assigned.length + godown.loaded.length;
          return (
            <div key={godown.warehouseId} className="space-y-3 py-4 first:pt-0 last:pb-0">
              <div>
                <p className="font-medium text-muted-foreground">
                  {[t("To load"), name].filter(Boolean).join(" · ")}
                </p>
                <p className="font-heading text-2xl font-extrabold">
                  {totalCylinders(missing) > 0 ? formatCylinderMap(missing) : t("All on your truck already")}
                </p>
                <p className="text-muted-foreground">
                  {t("For {{count}} orders that need {{quantity}}", {
                    count,
                    quantity: formatCylinderMap(plan.needed),
                  })}
                </p>
              </div>
              <LoadTruckDialog godown={godown} name={name} filled={filled} myOrders={myOrders} />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function LoadTruckDialog({
  godown,
  name,
  filled,
  myOrders,
}: {
  godown: GodownLoad;
  name?: string;
  filled: Record<string, number>;
  myOrders: Order[];
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [typed, setTyped] = useState<Record<string, number>>({});
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const loadTruck = useDeliveryLoadTruckApi();
  const askExtra = useDeliveryRequestExtraLoadApi();
  const mode = agencyConfig?.businessConfig.extraLoadMode ?? "off";
  const isBusy = loadTruck.isPending || askExtra.isPending;

  const chosen = godown.assigned.filter((order) => !skipped.includes(order._id));
  const { needed, onTruck, missing } = planLoad(godown, chosen, filled, myOrders);
  const types =
    mode === "off"
      ? Object.keys(needed)
      : [...new Set([...Object.keys(needed), ...(agencyConfig?.businessConfig.cylinderTypes ?? [])])];
  // Extra is asked for on an order, so without one there is nothing to ask on.
  const canTakeExtra = mode === "allowed" || (mode === "approval" && chosen.length > 0);
  const quantity = Object.fromEntries(
    types.map((type) => {
      const suggested = missing[type] ?? 0;
      const wanted = typed[type] ?? suggested;
      return [type, canTakeExtra ? wanted : Math.min(wanted, suggested)];
    }),
  );

  const extra = positive(
    Object.fromEntries(types.map((type) => [type, quantity[type] - (missing[type] ?? 0)])),
  );
  const approved = sumQuantities(
    chosen.flatMap((order) => (order.extraLoad?.status === "approved" ? [order.extraLoad] : [])),
  );
  const isWaiting = chosen.some((order) => order.extraLoad?.status === "pending");
  const needsApproval =
    mode === "approval" && Object.entries(extra).some(([type, qty]) => qty > (approved[type] ?? 0));

  const total = totalCylinders(needed);
  const ready = Object.entries(needed).reduce(
    (sum, [type, qty]) => sum + Math.min(qty, (onTruck[type] ?? 0) + quantity[type]),
    0,
  );

  function toggle(orderId: string, isTaken: boolean) {
    setSkipped((before) => (isTaken ? before.filter((id) => id !== orderId) : [...before, orderId]));
    // The suggestion follows the ticks again.
    setTyped({});
  }

  function submit() {
    loadTruck.mutate(
      { orderIds: chosen.map((order) => order._id), warehouseId: godown.warehouseId, quantity: positive(quantity) },
      {
        onSuccess: () => {
          toast.success(t("Truck loaded."));
          setOpen(false);
          setTyped({});
          setSkipped([]);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // An order may have been cancelled, or extra approved, since the list was loaded.
        if (next) queryClient.invalidateQueries({ queryKey: ["delivery", "orders"] });
      }}
    >
      <DialogTrigger asChild>
        <Button className="h-12 w-full text-base">
          <Truck className="mr-1 h-5 w-5" /> {t("Load truck")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {[t("Load truck"), name].filter(Boolean).join(" · ")}
          </DialogTitle>
        </DialogHeader>

        {godown.assigned.length > 0 && (
          <fieldset>
            <legend className="mb-2 font-medium">{t("Orders to take now")}</legend>
            <ul className="divide-y rounded-lg border">
              {godown.assigned.map((order) => (
                <li key={order._id}>
                  <label className="flex min-h-12 items-center gap-3 px-3 py-2">
                    <Checkbox
                      checked={!skipped.includes(order._id)}
                      onCheckedChange={(checked) => toggle(order._id, checked === true)}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">{refName(order.consumer)}</span>
                    <span className="shrink-0 text-muted-foreground">{formatCylinderMap(order.quantity)}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Untick an order you are not taking now. A customer can't cancel an order once it is loaded.")}
            </p>
          </fieldset>
        )}

        {types.length > 0 && (
          <fieldset>
            <legend className="font-medium">{t("Take from the godown")}</legend>
            {types.map((type) => (
              <QuantityStepper
                key={type}
                type={type}
                hint={t("{{needed}} needed, {{count}} on your truck", {
                  needed: needed[type] ?? 0,
                  count: onTruck[type] ?? 0,
                })}
                value={quantity[type]}
                max={canTakeExtra ? undefined : (missing[type] ?? 0)}
                onChange={(qty) => setTyped({ ...typed, [type]: qty })}
              />
            ))}
          </fieldset>
        )}

        {ready < total && (
          <p className="rounded-md border border-warn/30 bg-warn-bg p-3 text-sm text-warn" role="status">
            {t("You will have {{count}} of {{total}}. Give these first, then load the rest from the godown.", {
              count: ready,
              total,
            })}
          </p>
        )}
        {totalCylinders(extra) > 0 && (
          <p className="text-sm text-muted-foreground">
            {t("{{quantity}} extra stay in your truck stock. No customer is billed for them.", {
              quantity: formatCylinderMap(extra),
            })}
          </p>
        )}
        {isWaiting && <p className="text-sm">{t("Your agency has not answered your request for extra yet.")}</p>}
        {totalCylinders(approved) > 0 && (
          <p className="text-sm">
            {t("Approved: you can load {{quantity}} extra.", { quantity: formatCylinderMap(approved) })}
          </p>
        )}

        <DialogFooter>
          {needsApproval ? (
            <Button
              className="h-12 text-base"
              disabled={isBusy || isWaiting}
              onClick={() =>
                askExtra.mutate(
                  { orderId: chosen[0]._id, quantity: extra },
                  {
                    onSuccess: () => {
                      toast.success(t("Request sent to your agency."));
                      // Back to what the orders need, which can be loaded meanwhile.
                      setTyped({});
                    },
                  },
                )
              }
            >
              {t("Ask for approval")}
            </Button>
          ) : (
            <Button
              className="h-12 text-base"
              disabled={isBusy || !agencyConfig || (chosen.length > 0 ? ready === 0 : totalCylinders(quantity) === 0)}
              onClick={submit}
            >
              {totalCylinders(quantity) > 0
                ? t("Load {{count}} cylinders", { count: totalCylinders(quantity) })
                : t("Use what is on my truck")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
