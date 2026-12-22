"use client";

import Link from "next/link";
import { PAYMENT_METHOD_LABEL } from "@/constant/paymentMethod";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { CashMatchBadge } from "@/module/dayClose/component/CashMatch";
import type { MoneyHistoryRow, MoneyHistoryType } from "@/types";
import { formatDateTime, formatMoney } from "@/utils/format";

// English keys, translated where they are shown.
const TITLE: Record<MoneyHistoryType, string> = {
  payment: "Payment taken",
  udhar_given: "Udhar Given",
  repayment: "Udhar paid back",
  adjustment: "Udhar corrected",
  cash_count: "Cash counted",
  order_closed: "Order checked and completed",
  order_closed_short: "Order completed with fewer cylinders",
  order_cancelled: "Order cancelled",
};

export function MoneyHistoryItem({ row }: { row: MoneyHistoryRow }) {
  const { t } = useTranslation();
  const isUdhar = row.type === "payment" && row.method === "credit";

  return (
    <li className="flex items-start justify-between gap-3 p-4">
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">
          {isUdhar ? t("Order put on udhar") : t(TITLE[row.type])}
          {row.method && !isUdhar && (
            <span className="font-normal text-muted-foreground"> · {t(PAYMENT_METHOD_LABEL[row.method])}</span>
          )}
        </p>
        <p className="flex flex-wrap gap-x-2">
          {row.customer && (
            <Link href={`/admin/customers/${row.customer._id}`} className="text-link hover:underline">
              {row.customer.name}
            </Link>
          )}
          {row.agent && (
            <Link href={`/admin/delivery-agents/${row.agent._id}`} className="text-link hover:underline">
              {row.agent.name}
            </Link>
          )}
          {row.order && (
            <Link href={`/admin/orders/${row.order}`} className="text-link hover:underline">
              #{row.order.slice(-6).toUpperCase()}
            </Link>
          )}
        </p>
        {row.note && <p className="break-words">{row.note}</p>}
        <p className="text-sm text-muted-foreground">
          {row.actor && <>{t("By {{name}}", { name: row.actor.name })} · </>}
          {formatDateTime(row.at)}
        </p>
      </div>
      {row.amount !== null && (
        <div className="shrink-0 space-y-1 text-right">
          <p className="font-semibold tabular-nums">{formatMoney(row.amount)}</p>
          {row.expected !== null && <CashMatchBadge counted={row.amount} expected={row.expected} />}
        </div>
      )}
    </li>
  );
}
