"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useMyDayCloseApi, useSubmitHandoverApi } from "@/hooks/api/dayClose/useDeliveryDayCloseApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { CashMatchNote } from "@/module/dayClose/component/CashMatch";
import { HandoverLine } from "@/module/dayClose/component/EarlierDays";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, formatDate, formatDateTime, formatMoney } from "@/utils/format";
import type { MyDayClose } from "@/types";
import { TruckStockDialog } from "./TruckStockDialog";

// End of day: the agent gives the cash to the agency and the empties to a warehouse.
export function HandoverPage() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyDayCloseApi();
  const { data: self } = useDeliverySelfApi();
  const empties = self?.emptyInventory ?? {};

  return (
    <div className="space-y-4">
      <PageHeader title={t("End of day")} help={TUTORIALS.delivery.handover} description={t("Give your cash to the agency and your empties to the warehouse.")} />

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : !data ? (
        <EmptyState
          title={t("Could not load your cash")}
          description={t("Check your internet connection and try again.")}
          action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
        />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-3">
              <div>
                <p className="text-muted-foreground">{t("Cash to hand over")}</p>
                <p className="font-heading text-3xl font-extrabold tabular-nums">{formatMoney(data.cash)}</p>
              </div>
              <dl className="space-y-1.5 border-t pt-3">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{t("UPI today, already with the agency")}</dt>
                  <dd className="font-medium tabular-nums">{formatMoney(data.collectedToday.upi)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <HandOverCard data={data} />

          {totalCylinders(empties) > 0 && (
            <Card>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-muted-foreground">{t("Empties on your truck")}</p>
                  <p className="text-lg font-bold">{formatCylinderMap(empties)}</p>
                </div>
                <div className="grid">
                  <TruckStockDialog kind="empty" available={empties} />
                </div>
              </CardContent>
            </Card>
          )}

          {data.recent.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t("Earlier handovers")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {data.recent.map((handover) => (
                    <HandoverLine
                      key={handover._id}
                      handover={handover}
                      title={handover.date ? formatDate(handover.date) : "—"}
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function HandOverCard({ data }: { data: MyDayClose }) {
  const { t } = useTranslation();
  const submit = useSubmitHandoverApi();
  const [isEditing, setIsEditing] = useState(false);
  // Null until something is typed: then it is all of it, the usual case.
  const [typed, setTyped] = useState<string | null>(null);
  const { waiting } = data;
  const amount = typed ?? String(data.cash);
  const isValid = Number(amount) > 0;

  if (waiting && !isEditing) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <div>
            <p className="text-lg font-bold">{t("Waiting for the agency to collect it")}</p>
            <p className="text-muted-foreground">
              {t("You sent {{amount}}", { amount: formatMoney(waiting.declaredCash ?? 0) })}
              {waiting.submittedAt && ` · ${formatDateTime(waiting.submittedAt)}`}
            </p>
          </div>
          <CashMatchNote counted={waiting.declaredCash ?? 0} expected={data.cash} />
          <Button variant="outline" className="h-12 w-full text-base" onClick={() => setIsEditing(true)}>
            {t("Change the amount")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!waiting && data.cash === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title={t("No cash to hand over")}
        description={t("Cash you collect on a delivery appears here.")}
        action={
          <Button asChild variant="outline">
            <Link href="/delivery/orders">{t("My Deliveries")}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="handover-amount">{t("Cash you are giving")} (₹)</Label>
          <Input
            id="handover-amount"
            type="number"
            inputMode="decimal"
            min={0.01}
            step="0.01"
            className="h-12 text-xl font-bold tabular-nums"
            value={amount}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        {isValid && <CashMatchNote counted={Number(amount)} expected={data.cash} />}
        <Button
          className="h-12 w-full text-base"
          disabled={submit.isPending || !isValid}
          onClick={() =>
            submit.mutate(
              { amount: Number(amount) },
              {
                onSuccess: () => {
                  toast.success(t("Sent. Now give the cash to the agency."));
                  setIsEditing(false);
                  setTyped(null);
                },
              },
            )
          }
        >
          {t("Hand over {{amount}}", { amount: formatMoney(isValid ? Number(amount) : 0) })}
        </Button>
      </CardContent>
    </Card>
  );
}
