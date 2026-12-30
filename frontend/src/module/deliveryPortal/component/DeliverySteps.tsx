"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Choices } from "@/components/Choices";
import { PaymentSplit } from "@/components/PaymentSplit";
import { Skeleton } from "@/components/ui/skeleton";
import { QuantityStepper } from "@/components/QuantityStepper";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useDeliveryDeliverOrderApi,
  useDeliveryOrderDetailApi,
  useDeliveryOrdersListApi,
} from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { AddDeliveryPhoto } from "./AddDeliveryPhoto";
import { CompleteMyOrder } from "./CompleteMyOrder";
import { SaveDoorLocation } from "./SaveDoorLocation";
import { UpiPayment, upiAccountOf } from "@/components/UpiPayment";
import { deliveredSoFar, totalCylinders, unitPriceOf } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, formatMoney, refField, refName } from "@/utils/format";
import { visitReceiptMessage } from "@/utils/whatsapp";
import { amountOf, hasNegative, NOTHING_PAID, paymentsOf, splitRest, toPaisa, totalOf } from "@/utils/paymentSplit";
import type { GeoPoint, Order, PaymentMethod } from "@/types";
import { dueThisVisit, isBeingDelivered, isWaitingForAgency, spareFilled, withExtra } from "../util/agentRun";

const STEP_TITLES = [
  "Ask for the delivery OTP",
  "Cylinders delivered",
  "Empty cylinders collected",
  "Payment",
];

interface Done {
  message: string;
  phone?: string;
  receipt: string;
  /** The OTP just proved that the agent is at the door. */
  hasNoLocation: boolean;
  /** Not needed by this customer, so still on the truck. */
  leftOnTruck: number;
}

export function DeliverySteps({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading: isOrderLoading } = useDeliveryOrderDetailApi(orderId);
  const { data: self, isLoading: isSelfLoading } = useDeliverySelfApi();
  // Set on success: the order's own status changes then, and must not swap the
  // "done" screen for the "nothing to deliver" one.
  const [done, setDone] = useState<Done | null>(null);

  if (done) {
    return (
      <Frame>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center" role="status">
          <CircleCheck className="h-16 w-16 text-good" strokeWidth={1.5} />
          <h1 className="text-2xl font-bold">{t("Saved")}</h1>
          <p className="max-w-xs text-muted-foreground">{t(done.message)}</p>
        </div>
        {order?.status === "completed" ? (
          <p className="rounded-lg bg-good-bg p-3 text-center text-good" role="status">
            {t("This order is fully completed.")}
          </p>
        ) : (
          order && (order.status === "delivered" || isWaitingForAgency(order)) && <CompleteMyOrder order={order} />
        )}
        <AddDeliveryPhoto orderId={orderId} />
        {done.hasNoLocation && <SaveDoorLocation orderId={orderId} />}
        {done.leftOnTruck > 0 && (
          <div className="space-y-2 rounded-xl border bg-card p-3">
            <p>
              {t("{{count}} filled cylinders are still on your truck. Take them back to the godown, or use them for another order.", {
                count: done.leftOnTruck,
              })}
            </p>
            <Button asChild variant="outline" className="h-12 w-full text-base">
              <Link href="/delivery/truck">{t("Return filled cylinders")}</Link>
            </Button>
          </div>
        )}
        <WhatsAppButton
          label="Send receipt on WhatsApp"
          className="h-12 text-base"
          phone={done.phone}
          message={done.receipt}
        />
        <Button asChild className="h-12 text-base">
          <Link href="/delivery/orders" replace>
            {t("Back to my deliveries")}
          </Link>
        </Button>
      </Frame>
    );
  }
  if (isOrderLoading || isSelfLoading) {
    return (
      <Frame>
        <Skeleton className="h-96 w-full" />
      </Frame>
    );
  }
  if (!order || !self || !isBeingDelivered(order)) {
    return (
      <Frame>
        <p className="flex-1 pt-10 text-center text-muted-foreground">
          {order && self ? t("This order is not out for delivery.") : t("Could not load this order. Try again.")}
        </p>
        <Button asChild variant="outline" className="h-12 text-base">
          <Link href="/delivery/orders" replace>
            {t("Back to my deliveries")}
          </Link>
        </Button>
      </Frame>
    );
  }
  return <StepForm order={order} truck={self.filledInventory ?? {}} onDone={setDone} />;
}

// Covers the whole screen on a phone, so nothing else can be tapped mid-delivery.
function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 max-md:fixed max-md:inset-0 max-md:z-50 max-md:overflow-y-auto max-md:bg-background max-md:px-4 max-md:pt-[calc(1rem+env(safe-area-inset-top))] max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] md:min-h-[32rem] in-app:max-md:has-[input:focus]:pb-[50dvh]">
      {children}
    </div>
  );
}

function StepForm({
  order,
  truck,
  onDone,
}: {
  order: Order;
  truck: Record<string, number>;
  onDone: (done: Done) => void;
}) {
  const { t, tError } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const deliver = useDeliveryDeliverOrderApi();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const canComplete = (agencyConfig?.businessConfig.agentCompleteMode ?? "off") !== "off";
  const canSellExtra = agencyConfig?.businessConfig.agentsCanSellExtra ?? false;
  const { data: myOrders } = useDeliveryOrdersListApi({ limit: 100 });
  const upi = upiAccountOf(agencyConfig);

  // Until the other orders are known, nothing on the truck counts as spare.
  const spare = canSellExtra && myOrders ? spareFilled(truck, myOrders.data) : {};
  const spareOf = (type: string) => (unitPriceOf(order, type) === null ? 0 : (spare[type] ?? 0));
  const types = Object.keys(order.originQuantity).filter((type) => order.quantity[type] > 0 || spareOf(type) > 0);
  const canGive = (type: string) => Math.min(order.quantity[type] ?? 0, truck[type] ?? 0);

  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [delivered, setDelivered] = useState<Record<string, number>>(() =>
    Object.fromEntries(types.map((type) => [type, canGive(type)])),
  );
  const [restPlan, setRestPlan] = useState<"later" | "not_needed">("later");
  const [typedEmpties, setTypedEmpties] = useState<Record<string, number>>({});
  const [amounts, setAmounts] = useState(NOTHING_PAID);
  const [receiptNumber, setReceiptNumber] = useState("");

  const customer = typeof order.consumer === "string" ? null : order.consumer;
  const heldBefore = (type: string) =>
    (customer?.emptyInventory?.[type] ?? 0) + (customer?.filledInventory?.[type] ?? 0);
  // Same rule as the backend: only what they had before this visit, never
  // the full ones just handed over. More needs the count corrected first.
  const empties = Object.fromEntries(
    types.map((type) => [type, Math.min(typedEmpties[type] ?? 0, heldBefore(type))]),
  );

  const restCount = types.reduce((sum, type) => sum + Math.max(0, (order.quantity[type] ?? 0) - (delivered[type] ?? 0)), 0);
  const { billed, extraCount } = withExtra(order, delivered);
  // Nothing handed over on any visit means there is nothing to record.
  const deliveredAny = totalCylinders(delivered) > 0 || totalCylinders(deliveredSoFar(order)) > 0;
  const owes = billed.amountRemaining > 0;
  // Only what the agent typed is recorded. The rest stays unpaid on the order,
  // and the agency decides when completing it: paid, or udhar.
  const visitDue = dueThisVisit(billed, delivered);
  const paid = totalOf(amounts);
  const khataAmount = amountOf(amounts, "credit");
  const paidMoney = toPaisa(paid - khataAmount);
  const advance = order.customerAdvance ?? 0;
  const { fromAdvance, toUdhar, unpaid: overAdvance } = splitRest(khataAmount, advance, hasUdhar);
  const unpaid = toPaisa(Math.max(0, visitDue - paid));
  const paidAhead = toPaisa(Math.max(0, paid - visitDue));
  const amountMissing = visitDue > 0 && paid <= 0;
  const amountWrong =
    owes && (amountMissing || overAdvance > 0 || paid > billed.amountRemaining || hasNegative(amounts));

  // The step is in the URL so the phone's back button goes back one step. After
  // a reload the answers are gone, so it starts again from the OTP.
  const requested = Number(searchParams.get("step")) || 1;
  const step = otp.trim() ? Math.min(Math.max(requested, 1), STEP_TITLES.length) : 1;
  const isLast = step === STEP_TITLES.length;

  function goBack() {
    if (step > 1) router.back();
    else router.replace(`/delivery/orders/${order._id}`);
  }

  function save() {
    const restNotNeeded = restCount > 0 && restPlan === "not_needed";
    const money = owes ? paymentsOf(amounts, receiptNumber) : [];
    // The backend takes this from the customer's advance first, like the summary above the button.
    const payments = owes && khataAmount > 0 ? [...money, { amount: khataAmount, method: "credit" }] : money;
    const forReceipt: { amount: number; method: PaymentMethod }[] = [
      ...money,
      { amount: fromAdvance, method: "advance" },
      { amount: toUdhar, method: "credit" },
    ];
    deliver.mutate(
      {
        orderId: order._id,
        deliveredQuantity: delivered,
        collectedEmpties: empties,
        payments: payments.length > 0 ? payments : undefined,
        otp: otp.trim(),
        restNotNeeded: restNotNeeded || undefined,
      },
      {
        onSuccess: () =>
          onDone({
            message:
              canComplete && (restCount === 0 || restNotNeeded)
                ? "The delivery is saved. One step is left: complete the order."
                : restCount === 0
                ? "Delivered — waiting on customer and admin verification."
                : restNotNeeded
                  ? "Saved. Your agency will complete this order."
                  : "Partial delivery recorded.",
            phone: refField<string>(order.consumer, "phone"),
            leftOnTruck: restNotNeeded ? restCount : 0,
            hasNoLocation: !refField<GeoPoint>(order.consumer, "location"),
            receipt: visitReceiptMessage(
              t,
              order,
              { delivered, empties, payments: forReceipt, unpaid },
              agencyConfig?.agency.name,
            ),
          }),
        onError: (error) => {
          if (error.code !== "INVALID_DELIVERY_OTP") return;
          setOtpError(tError(error));
          router.push(pathname);
        },
      },
    );
  }

  return (
    <Frame>
      <header className="space-y-3">
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="icon" aria-label={t("Go back")} onClick={goBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <p className="truncate font-semibold">{refName(order.consumer)}</p>
            <p className="text-sm text-muted-foreground">
              {t("Step {{step}} of {{total}}", { step, total: STEP_TITLES.length })}
            </p>
          </div>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {STEP_TITLES.map((title, index) => (
            <span key={title} className={`h-1.5 flex-1 rounded-full ${index < step ? "bg-primary" : "bg-border"}`} />
          ))}
        </div>
      </header>

      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (isLast) save();
          else router.push(`${pathname}?step=${step + 1}`);
        }}
      >
        <h1 className="text-2xl font-bold">{t(STEP_TITLES[step - 1])}</h1>

        <div className="flex-1 space-y-4">
          {step === 1 && (
            <>
              <p className="text-muted-foreground">
                {t("The customer can see it on their order. It proves you reached them.")}
              </p>
              <Input
                id="delivery-otp"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                aria-label={t("Delivery OTP")}
                aria-invalid={!!otpError}
                aria-describedby={otpError ? "otp-error" : undefined}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value);
                  setOtpError(null);
                }}
                className="h-16 text-center font-heading text-3xl font-bold tracking-[0.3em] md:h-16 md:text-3xl"
              />
              {otpError && (
                <p id="otp-error" role="alert" className="text-destructive">
                  {t(otpError)}
                </p>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <div className="divide-y rounded-xl border bg-card px-4">
                {types.map((type) => (
                  <QuantityStepper
                    key={type}
                    type={type}
                    value={delivered[type] ?? 0}
                    max={canGive(type) + spareOf(type)}
                    hint={[
                      t("{{ordered}} to deliver, {{truck}} on your truck", {
                        ordered: order.quantity[type] ?? 0,
                        truck: truck[type] ?? 0,
                      }),
                      spareOf(type) > 0 && t("{{count}} spare", { count: spareOf(type) }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    onChange={(qty) => setDelivered({ ...delivered, [type]: qty })}
                  />
                ))}
              </div>
              {extraCount > 0 && (
                <p className="rounded-lg border border-warn/30 bg-warn-bg p-3 text-warn" role="status">
                  {t("{{count}} more than ordered. {{amount}} is added to the bill.", {
                    count: extraCount,
                    amount: formatMoney(toPaisa(billed.totalAmount - order.totalAmount)),
                  })}
                </p>
              )}
              {!deliveredAny && <p className="text-warn">{t("Enter at least one cylinder to continue.")}</p>}
              {restCount > 0 && deliveredAny && (
                <fieldset>
                  <legend className="mb-2 font-semibold">
                    {t("What about the other {{count}}?", { count: restCount })}
                  </legend>
                  <Choices
                    idPrefix="rest"
                    value={restPlan}
                    onChange={setRestPlan}
                    options={[
                      { value: "later", label: "I will bring them later" },
                      { value: "not_needed", label: "Customer does not need them" },
                    ]}
                  />
                </fieldset>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <p className="text-muted-foreground">{t("Count what you put on your truck. Leave 0 if there are none.")}</p>
              <div className="divide-y rounded-xl border bg-card px-4">
                {types.map((type) => (
                  <QuantityStepper
                    key={type}
                    type={type}
                    value={empties[type]}
                    max={heldBefore(type)}
                    hint={
                      heldBefore(type) > 0
                        ? t("{{held}} with the customer", { held: heldBefore(type) })
                        : t("None on record. Ask your agency to correct the count.")
                    }
                    onChange={(qty) => setTypedEmpties({ ...typedEmpties, [type]: qty })}
                  />
                ))}
              </div>
            </>
          )}

          {isLast && (
            <>
              <dl className="space-y-1.5 rounded-xl border bg-card p-4 text-sm">
                <SummaryRow label={t("Delivered")} value={formatCylinderMap(delivered)} />
                <SummaryRow label={t("Empties collected")} value={formatCylinderMap(empties)} />
                <SummaryRow label={t("Left on this order")} value={formatMoney(billed.amountRemaining)} />
                {visitDue !== billed.amountRemaining && (
                  <SummaryRow label={t("For the cylinders given")} value={formatMoney(visitDue)} />
                )}
              </dl>
              {owes ? (
                <>
                  <fieldset className="space-y-2">
                    <legend className="mb-1 font-semibold">{t("How did they pay?")}</legend>
                    <p className="text-sm text-muted-foreground">
                      {t("Fill in one or more.")}
                      {advance > 0 && ` ${t("They have {{amount}} paid ahead.", { amount: formatMoney(advance) })}`}
                    </p>
                    <PaymentSplit
                      idPrefix="pay"
                      amounts={amounts}
                      onChange={setAmounts}
                      expected={paid > visitDue || visitDue === 0 ? billed.amountRemaining : visitDue}
                      max={billed.amountRemaining}
                      khata={
                        hasUdhar
                          ? { label: "Udhar", expected: visitDue }
                          : advance > 0
                            ? { label: "Advance", expected: Math.min(visitDue, toPaisa(paidMoney + advance)) }
                            : undefined
                      }
                    />
                    {overAdvance > 0 && (
                      <p className="text-sm text-destructive">
                        {t("Only {{amount}} is paid ahead.", { amount: formatMoney(advance) })}
                      </p>
                    )}
                    {visitDue < billed.amountRemaining && (
                      <p className="text-sm text-muted-foreground">
                        {t(
                          restPlan === "not_needed"
                            ? "If they pay for the whole order, up to {{amount}}, the extra goes to their khata for next time."
                            : "They can also pay now for the cylinders you bring later, up to {{amount}} in all.",
                          { amount: formatMoney(billed.amountRemaining) },
                        )}
                      </p>
                    )}
                    {amountMissing && <p className="text-sm text-destructive">{t("Enter an amount above ₹0.")}</p>}
                  </fieldset>
                  {!amountWrong && (
                    <dl className="space-y-1.5 rounded-xl border bg-card p-4" role="status">
                      <SummaryRow label={t("Paid now")} value={formatMoney(paidMoney)} />
                      {paidAhead > 0 && (
                        <SummaryRow label={t(restCount > 0 && restPlan === "not_needed" ? "Extra, goes to their khata" : "Of this, for cylinders to come")} value={formatMoney(paidAhead)} />
                      )}
                      {fromAdvance > 0 && <SummaryRow label={t("From their advance")} value={formatMoney(fromAdvance)} />}
                      {toUdhar > 0 && <SummaryRow warn label={t("Goes to udhar")} value={formatMoney(toUdhar)} />}
                      {unpaid > 0 && <SummaryRow warn label={t("Still to be paid")} value={formatMoney(unpaid)} />}
                      {unpaid > 0 && (
                        <p className="text-sm text-muted-foreground">
                          {t("Your agency decides about this when it completes the order.")}
                        </p>
                      )}
                    </dl>
                  )}
                  {paidMoney > 0 && (
                    <div className="space-y-1.5">
                      <Label htmlFor="receipt">{t("Receipt number (optional)")}</Label>
                      <Input
                        id="receipt"
                        maxLength={100}
                        value={receiptNumber}
                        onChange={(e) => setReceiptNumber(e.target.value)}
                      />
                    </div>
                  )}
                  {upi && amountOf(amounts, "upi") > 0 && !amountWrong && (
                    <div className="space-y-3 rounded-xl border bg-card p-4">
                      <UpiPayment {...upi} amount={amountOf(amounts, "upi")} note={`Order ${order._id.slice(-6).toUpperCase()}`} />
                      <p className="text-center text-sm text-muted-foreground">
                        {t("Ask the customer to scan this. Save only after they show you the payment went through.")}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <p className="rounded-lg bg-good-bg p-3 text-good">{t("This order is already paid.")}</p>
              )}
            </>
          )}
        </div>

        <Button
          type="submit"
          className="h-12 shrink-0 text-base"
          disabled={deliver.isPending || (step === 1 && !otp.trim()) || (step === 2 && !deliveredAny) || (isLast && amountWrong)}
        >
          {!isLast
            ? t("Next")
            : deliver.isPending
              ? t("Saving...")
              : t("Save delivery")}
        </Button>
      </form>
    </Frame>
  );
}

function SummaryRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`text-right font-semibold tabular-nums ${warn ? "text-warn" : ""}`}>{value}</dd>
    </div>
  );
}
