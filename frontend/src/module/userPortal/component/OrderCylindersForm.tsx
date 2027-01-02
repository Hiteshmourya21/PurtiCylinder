"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { QuantityStepper } from "@/components/QuantityStepper";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { useUserOrdersListApi, useUserPlaceOrderApi } from "@/hooks/api/orders/useUserOrdersApi";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/utils/format";
import { currentOrder, lastOrderQuantity, suggestedWindows } from "../util/customerOrders";
import { DeliveryLocationNotice } from "./DeliveryLocationNotice";

/** `again`: starts with the customer's last order filled in. Placing it is still their tap. */
export function OrderCylindersForm({ again }: { again: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: self, isLoading: isSelfLoading } = useUserSelfApi();
  const { data: agencyConfig, isLoading: isConfigLoading } = useUserAgencyConfigurationApi();
  const { data: pastOrders, isLoading: isOrdersLoading } = useUserOrdersListApi({ limit: 10 });
  // Null until they change something.
  const [chosen, setChosen] = useState<Record<string, number> | null>(null);
  // "any", "custom", or the label of a ready-made window.
  const [slotChoice, setSlotChoice] = useState("any");
  const [windows] = useState(() => suggestedWindows(new Date()));
  const [slotDate, setSlotDate] = useState("");
  const [slotStartTime, setSlotStartTime] = useState("");
  const [slotEndTime, setSlotEndTime] = useState("");
  const placeOrder = useUserPlaceOrderApi();

  const cylinderTypes = agencyConfig?.businessConfig.cylinderTypes ?? [];
  const orders = pastOrders?.data ?? [];
  const lastQuantity = again ? lastOrderQuantity(orders, cylinderTypes) : {};
  const quantity = chosen ?? lastQuantity;
  // Someone who scans twice shouldn't order twice by accident.
  const openOrder = again ? currentOrder(orders) : undefined;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const priceFor = (type: string) =>
    self?.cylinderPrices?.[type] ?? agencyConfig?.businessConfig.defaultCylinderPrices[type] ?? 0;
  const total = Object.entries(quantity).reduce((sum, [type, qty]) => sum + qty * priceFor(type), 0);
  const totalQty = Object.values(quantity).reduce((sum, n) => sum + n, 0);

  function handleSubmit() {
    if (totalQty <= 0) {
      toast.error(t("Enter at least one cylinder quantity."));
      return;
    }
    let requestedSlot: { windowStart: string; windowEnd: string } | undefined;
    const window = windows.find((option) => option.label === slotChoice);
    if (window) {
      requestedSlot = { windowStart: window.start.toISOString(), windowEnd: window.end.toISOString() };
    } else if (slotChoice === "custom") {
      if (!slotDate || !slotStartTime || !slotEndTime) {
        toast.error(t("Fill in the date and both times for your preferred delivery window."));
        return;
      }
      const windowStart = new Date(`${slotDate}T${slotStartTime}`);
      const windowEnd = new Date(`${slotDate}T${slotEndTime}`);
      if (windowEnd <= windowStart) {
        toast.error(t("The window's end time must be after its start time."));
        return;
      }
      requestedSlot = { windowStart: windowStart.toISOString(), windowEnd: windowEnd.toISOString() };
    }
    placeOrder.mutate(
      { quantity, ...(requestedSlot ? { requestedSlot } : {}) },
      {
        onSuccess: (order) => {
          toast.success(t("Order placed."));
          router.push(`/user/orders/${order._id}`);
        },
      },
    );
  }

  const isLoading = isSelfLoading || isConfigLoading || (again && isOrdersLoading);

  return (
    <div className="space-y-4">
      <PageHeader title={t("Order Cylinders")} help={TUTORIALS.user.order} description={t("Choose the cylinders you need and place your order.")} />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : cylinderTypes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("No cylinder types are configured yet.")}</p>
      ) : (
        <>
          {openOrder && openOrder.status !== "delivered" && (
            <p className="rounded-lg border bg-card p-3">
              {t("You already have an order on the way.")}{" "}
              <Link href={`/user/orders/${openOrder._id}`} className="font-semibold text-link underline">
                {t("Track order")}
              </Link>
            </p>
          )}
          {!chosen && totalQty > 0 && (
            <p className="text-muted-foreground">{t("This is the same as your last order. Change it if you need to.")}</p>
          )}
          <div className="divide-y rounded-xl border bg-card px-4">
            {cylinderTypes.map((type) => (
              <QuantityStepper
                key={type}
                type={type}
                value={quantity[type] ?? 0}
                hint={`${formatMoney(priceFor(type))} / ${t("cylinder")}`}
                onChange={(qty) => setChosen({ ...quantity, [type]: qty })}
              />
            ))}
          </div>

          {hasDeliveryPro && (
            <fieldset className="space-y-3">
              <legend className="mb-2 font-semibold">{t("When do you need it?")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { value: "any", label: "Any time" },
                  ...windows.map((option) => ({ value: option.label, label: option.label })),
                  { value: "custom", label: "Choose a time" },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={slotChoice === option.value}
                    onClick={() => setSlotChoice(option.value)}
                    className={cn(
                      "min-h-12 rounded-lg border bg-card px-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      slotChoice === option.value && "border-primary bg-accent font-semibold text-accent-foreground",
                    )}
                  >
                    {t(option.label)}
                  </button>
                ))}
              </div>
              {slotChoice === "custom" && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5 max-sm:col-span-2">
                    <Label htmlFor="slot-date">{t("Date")}</Label>
                    <Input id="slot-date" type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="slot-start">{t("Earliest")}</Label>
                    <Input
                      id="slot-start"
                      type="time"
                      value={slotStartTime}
                      onChange={(e) => setSlotStartTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="slot-end">{t("Latest")}</Label>
                    <Input
                      id="slot-end"
                      type="time"
                      value={slotEndTime}
                      onChange={(e) => setSlotEndTime(e.target.value)}
                    />
                  </div>
                </div>
              )}
              {slotChoice !== "any" && (
                <p className="text-sm text-muted-foreground">
                  {t("The agency will confirm or adjust this window before delivery.")}
                </p>
              )}
            </fieldset>
          )}

          {(self?.udharBalanceCache ?? 0) < 0 && (
            <p className="rounded-lg bg-good-bg p-3 text-good">
              {t("You have paid {{amount}} ahead. It can be used for this order.", {
                amount: formatMoney(-(self?.udharBalanceCache ?? 0)),
              })}
            </p>
          )}

          <DeliveryLocationNotice location={self?.location} />

          {/* Stays in view above the bottom tabs while the list scrolls. */}
          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-4 rounded-xl border bg-card p-3 shadow-lg md:bottom-4">
            <div>
              <p className="text-sm text-muted-foreground">{t("Estimated total")}</p>
              <p className="font-heading text-xl font-bold tabular-nums">{formatMoney(total)}</p>
            </div>
            <Button className="h-12 px-5 text-base" onClick={handleSubmit} disabled={placeOrder.isPending || totalQty <= 0}>
              <ShoppingCart className="h-5 w-5" /> {t("Place Order")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
