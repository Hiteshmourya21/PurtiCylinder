"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useMyDayCloseApi, useSubmitHandoverApi } from "@/hooks/api/dayClose/useDeliveryDayCloseApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { CashMatchNote } from "@/module/dayClose/component/CashMatch";
import { HandoverLine } from "@/module/dayClose/component/EarlierDays";
import { NoteCounter } from "@/module/dayClose/component/NoteCounter";
import { sumNotes } from "@/module/dayClose/util/notes";
import { formatCylinderMap, formatDate, formatDateTime, formatMoney } from "@/utils/format";
import type { MyDayClose, NoteCount } from "@/types";

// End of day: the agent counts the cash, sends it, then gives it to the agency.
export function HandoverPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useMyDayCloseApi();
  const { data: self } = useDeliverySelfApi();

  return (
    <div className="space-y-4">
      <PageHeader title={t("End of day")} description={t("Count your cash and give it to the agency.")} />

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : isError || !data ? (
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
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{t("Empties on your truck")}</dt>
                  <dd className="text-right font-medium">{formatCylinderMap(self?.emptyInventory)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <CountCard data={data} />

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

function CountCard({ data }: { data: MyDayClose }) {
  const { t } = useTranslation();
  const submit = useSubmitHandoverApi();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<NoteCount | null>(null);
  const { waiting } = data;
  const notes = draft ?? waiting?.declaredNotes ?? {};
  const counted = sumNotes(notes);

  if (waiting && !isEditing) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <div>
            <p className="text-lg font-bold">{t("Waiting for the agency to count")}</p>
            <p className="text-muted-foreground">
              {t("You sent {{amount}}", { amount: formatMoney(waiting.declaredCash ?? 0) })}
              {waiting.submittedAt && ` · ${formatDateTime(waiting.submittedAt)}`}
            </p>
          </div>
          <CashMatchNote counted={waiting.declaredCash ?? 0} expected={data.cash} />
          <Button variant="outline" className="h-12 w-full text-base" onClick={() => setIsEditing(true)}>
            {t("Change my count")}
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
        <NoteCounter notes={notes} onChange={setDraft} />
        <CashMatchNote counted={counted} expected={data.cash} />
        <Button
          className="h-12 w-full text-base"
          disabled={submit.isPending || counted === 0}
          onClick={() =>
            submit.mutate(
              { notes },
              {
                onSuccess: () => {
                  toast.success(t("Sent. The agency will count it with you."));
                  setIsEditing(false);
                  setDraft(null);
                },
              },
            )
          }
        >
          {t("Send {{amount}}", { amount: formatMoney(counted) })}
        </Button>
      </CardContent>
    </Card>
  );
}
