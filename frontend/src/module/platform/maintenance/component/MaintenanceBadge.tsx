"use client";

import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { daysUntil } from "../util/dueState";

// Says nothing until the payment is 30 days away, the same window the backend uses.
export function MaintenanceBadge({ dueAt }: { dueAt: string }) {
  const { t } = useTranslation();
  const days = daysUntil(dueAt);
  if (days > 30) return null;

  const text =
    days < 0
      ? t("{{n}} days overdue", { n: -days })
      : days === 0
        ? t("Due today")
        : t("Due in {{n}} days", { n: days });

  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        days < 0 ? "bg-bad-bg text-bad" : "bg-warn-bg text-warn",
      )}
    >
      {text}
    </span>
  );
}
