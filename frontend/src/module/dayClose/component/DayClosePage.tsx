"use client";

import { toast } from "sonner";
import { CircleCheck, IndianRupee, Scale, Truck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { KpiCard } from "@/components/KpiCard";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCloseDayApi, useDayCloseApi } from "@/hooks/api/dayClose/useDayCloseApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { QueueRow } from "@/module/today/component/QueueRow";
import { formatCylinderMap, formatDate, formatMoney, refName } from "@/utils/format";
import type { DayCloseAgent } from "@/types";
import { cashDifference } from "../util/cash";
import { EarlierDays, HandoverLine } from "./EarlierDays";
import { SettleDialog } from "./SettleDialog";
import { UdharTakenList } from "./UdharTakenList";

const mustSettle = (row: DayCloseAgent) => row.cash > 0 || !!row.waiting;
// Whoever is standing at the counter first, then whoever holds the most cash.
const byNeed = (a: DayCloseAgent, b: DayCloseAgent) =>
  Number(!!b.waiting) - Number(!!a.waiting) || b.cash - a.cash || a.agent.name.localeCompare(b.agent.name);

export function DayClosePage() {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useDayCloseApi();
  const closeDay = useCloseDayApi();

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!data) {
    return (
      <EmptyState
        title={t("Could not load the day close")}
        description={error?.message}
        action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
      />
    );
  }

  const left = data.agents.filter(mustSettle);
  const counted = data.settled.reduce((sum, handover) => sum + (handover.countedCash ?? 0), 0);
  const expected = data.settled.reduce((sum, handover) => sum + handover.expectedCash, 0);
  const difference = cashDifference(counted, expected);
  const { cash, upi, card } = data.collected;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Day close")}
        help={TUTORIALS.admin.dayClose}
        description={t("Collect the cash each agent holds, then close the day.")}
        actions={
          data.closedAt ? (
            <Badge variant="default">{t("Day closed")}</Badge>
          ) : (
            <ConfirmDialog
              destructive={false}
              trigger={
                <Button disabled={left.length > 0}>
                  <CircleCheck className="h-4 w-4" /> {t("Close the day")}
                </Button>
              }
              title={t("Close {{date}}?", { date: formatDate(data.date) })}
              description={t("Nothing more can be collected on this day. Cash collected later goes to the next day. This cannot be undone.")}
              confirmLabel={t("Close the day")}
              isPending={closeDay.isPending}
              onConfirm={(close) =>
                closeDay.mutate(
                  { date: data.date },
                  {
                    onSuccess: () => {
                      toast.success(t("Day closed."));
                      close();
                    },
                  },
                )
              }
            />
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label={t("Cash with agents")}
          value={formatMoney(data.cashWithAgents)}
          icon={Users}
          tone={data.cashWithAgents > 0 ? "warning" : "default"}
        />
        <KpiCard
          label={t("Paid by customers today")}
          value={formatMoney(cash + upi + card)}
          hint={t("Cash {{cash}}, UPI {{upi}}", { cash: formatMoney(cash), upi: formatMoney(upi) })}
          icon={IndianRupee}
        />
        <KpiCard label={t("Received from agents")} value={formatMoney(counted)} icon={CircleCheck} />
        <KpiCard
          label={t("Difference today")}
          value={`${difference > 0 ? "+" : ""}${formatMoney(difference)}`}
          hint={t("Received against expected")}
          icon={Scale}
          tone={difference < 0 ? "destructive" : "default"}
        />
      </div>

      <p className="rounded-lg border bg-card p-3" role="status">
        {data.closedAt
          ? t("{{date}} is closed. Cash you collect now goes to the next day.", { date: formatDate(data.date) })
          : left.length > 0
            ? t("Collect from {{names}} first. Then you can close the day.", {
                names: left.map((row) => row.agent.name).join(", "),
              })
            : t("No agent holds cash. You can close the day.")}
      </p>

      <Card>
        <CardHeader>
          <CardTitle>{t("Agents")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.agents.length === 0 ? (
            <EmptyState icon={Truck} title={t("No delivery agents yet")} />
          ) : (
            <ul className="space-y-2">
              {[...data.agents].sort(byNeed).map((row) => (
                <AgentRow key={row.agent._id} row={row} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {data.settled.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Received from agents today")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {data.settled.map((handover) => (
                <HandoverLine key={handover._id} handover={handover} title={refName(handover.agent)} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <EarlierDays today={data.date} />
    </div>
  );
}

function AgentRow({ row }: { row: DayCloseAgent }) {
  const { t } = useTranslation();
  const canCollect = mustSettle(row);
  const { upi, card } = row.collectedToday;
  // Only for the owner to know. Returning cylinders is the agent's job, on My Truck.
  const truck = [
    { label: "Empties: {{quantity}}", stock: row.emptyInventory },
    { label: "Faulty: {{quantity}}", stock: row.faultyInventory ?? {} },
    { label: "Filled: {{quantity}}", stock: row.filledInventory },
  ]
    .filter(({ stock }) => totalCylinders(stock) > 0)
    .map(({ label, stock }) => t(label, { quantity: formatCylinderMap(stock) }));

  return (
    <QueueRow
      title={row.agent.name}
      href={`/admin/delivery-agents/${row.agent._id}`}
      highlight={!!row.waiting}
      badge={
        row.waiting && (
          <Badge variant="warning">
            {t("Handing over {{amount}}", { amount: formatMoney(row.waiting.declaredCash ?? 0) })}
          </Badge>
        )
      }
      detail={
        <>
          <p className="font-heading text-2xl font-bold tabular-nums text-foreground">{formatMoney(row.cash)}</p>
          <p>{canCollect ? t("Cash with the agent") : t("No cash to collect")}</p>
          {upi + card > 0 && (
            <p>{t("UPI and card today {{amount}}, already with you", { amount: formatMoney(upi + card) })}</p>
          )}
          {truck.length > 0 && <p>{t("On the truck: {{list}}", { list: truck.join(" · ") })}</p>}
        </>
      }
      actions={canCollect && <SettleDialog row={row} />}
    >
      <UdharTakenList taken={row.udharTaken} />
    </QueueRow>
  );
}
