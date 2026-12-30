"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { PROBLEM_LABEL, PROBLEM_STATUS } from "@/constant/cylinderProblem";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { CylinderProblem } from "@/types";
import { formatDateTime, formatMoney, refName } from "@/utils/format";

export function ProblemSummary({ problem, children }: { problem: CylinderProblem; children?: ReactNode }) {
  const { t } = useTranslation();
  const status = PROBLEM_STATUS[problem.status];
  const outcome =
    problem.status === "done"
      ? problem.wish === "money"
        ? t("{{amount}} added to the khata", { amount: formatMoney(problem.creditAmount) })
        : t("Cylinder replaced")
      : problem.wish === "money"
        ? t("Wants the money back")
        : t("Wants another cylinder");
  return (
    <div className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">
          {problem.quantity} × {problem.cylinderType} kg · {t(PROBLEM_LABEL[problem.problem])}
        </p>
        <Badge variant={status.variant}>{t(status.label)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {[outcome, problem.agent && refName(problem.agent), formatDateTime(problem.createdAt)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {problem.note && <p className="text-sm">{problem.note}</p>}
      {problem.decisionNote && (
        <p className="text-sm">
          {t("Agency")}: {problem.decisionNote}
        </p>
      )}
      {children}
    </div>
  );
}
