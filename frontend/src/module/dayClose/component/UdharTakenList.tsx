"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PAYMENT_METHOD_LABEL } from "@/constant/paymentMethod";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { UdharTaken } from "@/types";
import { formatDateTime, formatMoney } from "@/utils/format";

const NOT_TOLD = { no_phone: "No phone number", no_app: "Does not use the app" } as const;

/** From whom an agent took udhar. Open when a customer can't have got the app's message, as only the owner can check those. */
export function UdharTakenList({ taken }: { taken: UdharTaken[] }) {
  const { t } = useTranslation();
  if (taken.length === 0) return null;
  const total = taken.reduce((sum, entry) => sum + entry.amount, 0);
  const notTold = taken.filter((entry) => entry.notTold).length;

  return (
    <details open={notTold > 0} className="group mt-2 border-t pt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
        {t("Udhar taken: {{amount}}", { amount: formatMoney(total) })}
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      {notTold > 0 && (
        <p className="text-sm text-warn">
          {t("{{count}} could not be told by the app. Ask them if the amount is right.", { count: notTold })}
        </p>
      )}
      <ul className="divide-y">
        {taken.map((entry) => (
          <li key={entry._id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              {entry.customer ? (
                <Link href={`/admin/customers/${entry.customer._id}`} className="tap font-medium hover:underline">
                  {entry.customer.name}
                </Link>
              ) : (
                <span className="font-medium">{t("Deleted")}</span>
              )}
              <p className="text-sm text-muted-foreground">
                {t(PAYMENT_METHOD_LABEL[entry.method])} · {formatDateTime(entry.at)}
              </p>
              {entry.notTold && <Badge variant="warning">{t(NOT_TOLD[entry.notTold])}</Badge>}
            </div>
            <span className="shrink-0 font-semibold tabular-nums">{formatMoney(entry.amount)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
