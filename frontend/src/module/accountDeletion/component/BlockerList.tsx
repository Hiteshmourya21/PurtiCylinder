"use client";

import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { DeletionBlocker } from "@/types";
import { formatMoney } from "@/utils/format";

function wording({ type, amount }: DeletionBlocker): [label: string, value: string] {
  switch (type) {
    case "open_orders":
      return ["Open orders", String(amount)];
    case "cylinders":
      return ["Cylinders to return", String(amount)];
    case "cash":
      return ["Cash to hand over", formatMoney(amount)];
    case "udhar":
      return amount < 0
        ? ["Money the agency owes back", formatMoney(-amount)]
        : ["Udhar to pay", formatMoney(amount)];
  }
}

/** What must be settled before an account can be deleted. */
export function BlockerList({ blockers }: { blockers: DeletionBlocker[] }) {
  const { t } = useTranslation();
  return (
    <ul className="divide-y rounded-lg border bg-card text-foreground">
      {blockers.map((blocker) => {
        const [label, value] = wording(blocker);
        return (
          <li key={blocker.type} className="flex justify-between gap-3 px-3 py-2">
            <span>{t(label)}</span>
            <span className="font-semibold tabular-nums">{value}</span>
          </li>
        );
      })}
    </ul>
  );
}
