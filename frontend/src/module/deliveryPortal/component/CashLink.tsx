"use client";

import Link from "next/link";
import { ChevronRight, Wallet } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useMyDayCloseApi } from "@/hooks/api/dayClose/useDeliveryDayCloseApi";
import { formatMoney } from "@/utils/format";

/** The way to the end-of-day page. Shown only while the agent holds cash. */
export function CashLink() {
  const { t } = useTranslation();
  const { data } = useMyDayCloseApi();
  if (!data || (data.cash === 0 && !data.waiting)) return null;

  return (
    <Link
      href="/delivery/handover"
      className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 py-3 hover:bg-muted"
    >
      <Wallet className="h-5 w-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{t("Cash with you: {{amount}}", { amount: formatMoney(data.cash) })}</span>
        <span className="block text-muted-foreground">
          {data.waiting ? t("Waiting for the agency to count") : t("Count and hand over at the end of the day")}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
