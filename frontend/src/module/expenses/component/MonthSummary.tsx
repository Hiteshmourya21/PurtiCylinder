"use client";

import { Card, CardContent } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import type { ExpenseMonth } from "@/types";
import { formatMoney } from "@/utils/format";
import { EXPENSE_CATEGORY_LABEL } from "../constant";

function Line({ label, amount, isTotal }: { label: string; amount: number; isTotal?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", isTotal ? "font-semibold" : "text-muted-foreground")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{formatMoney(amount)}</dd>
    </div>
  );
}

export function MonthSummary({ data: { moneyIn, moneyOut, left } }: { data: ExpenseMonth }) {
  const { t } = useTranslation();
  const hasCylinderCost = moneyOut.byCategory.some((row) => row.category === "cylinders");

  return (
    <Card>
      <CardContent className="space-y-4">
        <div>
          <p className="text-muted-foreground">{left < 0 ? t("More went out than came in") : t("Left over")}</p>
          <p className={cn("font-heading text-3xl font-bold tabular-nums", left < 0 ? "text-destructive" : "text-good")}>
            {formatMoney(Math.abs(left))}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-8">
          <dl className="space-y-1">
            <Line label={t("Money in")} amount={moneyIn.total} isTotal />
            <Line label={t("Paid for orders")} amount={moneyIn.orders} />
            <Line label={t("Udhar paid back")} amount={moneyIn.udhar} />
            {moneyIn.refunds > 0 && <Line label={t("Paid back by the factory")} amount={moneyIn.refunds} />}
          </dl>
          <dl className="space-y-1">
            <Line label={t("Money out")} amount={moneyOut.total} isTotal />
            {moneyOut.byCategory.map(({ category, amount }) => (
              <Line key={category} label={t(EXPENSE_CATEGORY_LABEL[category])} amount={amount} />
            ))}
          </dl>
        </div>
        {!hasCylinderCost && (
          <p className="rounded-lg bg-warn-bg p-3 text-warn">
            {t("Add what you paid for cylinders this month, or the amount left over looks too high.")}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {t("Udhar counts when the customer pays it. This is a simple view, not your tax accounts.")}
        </p>
      </CardContent>
    </Card>
  );
}
