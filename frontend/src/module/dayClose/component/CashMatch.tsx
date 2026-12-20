"use client";

import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/utils/format";
import { cashDifference } from "../util/notes";

/** Says in words whether the count fits, so it never depends on colour alone. */
export function CashMatchNote({ counted, expected }: { counted: number; expected: number }) {
  const { t } = useTranslation();
  const difference = cashDifference(counted, expected);
  const amount = formatMoney(Math.abs(difference));

  return (
    <p
      role="status"
      className={cn("rounded-lg p-3 font-medium", difference === 0 ? "bg-good-bg text-good" : "bg-warn-bg text-warn")}
    >
      {difference === 0
        ? t("The cash matches.")
        : difference < 0
          ? t("{{amount}} is missing.", { amount })
          : t("{{amount}} is extra.", { amount })}
    </p>
  );
}

export function CashMatchBadge({ counted, expected }: { counted: number; expected: number }) {
  const { t } = useTranslation();
  const difference = cashDifference(counted, expected);
  if (difference === 0) return <Badge variant="default">{t("Matches")}</Badge>;
  const amount = formatMoney(Math.abs(difference));
  return difference < 0 ? (
    <Badge variant="destructive">{t("Short {{amount}}", { amount })}</Badge>
  ) : (
    <Badge variant="warning">{t("Extra {{amount}}", { amount })}</Badge>
  );
}
