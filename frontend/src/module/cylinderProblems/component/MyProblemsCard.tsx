"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CallButton } from "@/components/CallButton";
import {
  useUserCylinderProblemsApi,
  useUserReportCylinderProblemApi,
} from "@/hooks/api/cylinderProblems/useUserCylinderProblemsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order } from "@/types";
import { refField } from "@/utils/format";
import { canStillReport } from "../util";
import { ProblemSummary } from "./ProblemSummary";
import { ReportProblemDialog } from "./ReportProblemDialog";

/** On the customer's order, once something was delivered. */
export function MyProblemsCard({ order, reportUntil }: { order: Order; reportUntil: Date | null }) {
  const { t } = useTranslation();
  const { data } = useUserCylinderProblemsApi(order._id);
  const report = useUserReportCylinderProblemApi();
  if (!data) return null;

  const available = canStillReport(order, data.data);
  const canReport = !!reportUntil && reportUntil > new Date() && Object.keys(available).length > 0;
  if (!canReport && data.data.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Problem with a cylinder")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.data.length > 0 && (
          <div className="divide-y">
            {data.data.map((problem) => {
              const phone = problem.agent && refField<string>(problem.agent, "phone");
              return (
                <ProblemSummary key={problem._id} problem={problem}>
                  {problem.status === "assigned" && (
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-muted p-3">
                      <div>
                        <p className="text-sm text-muted-foreground">{t("OTP for the agent")}</p>
                        <p className="font-heading text-2xl font-extrabold tracking-widest">{problem.otp}</p>
                      </div>
                      {phone && <CallButton phone={phone} />}
                    </div>
                  )}
                </ProblemSummary>
              );
            })}
          </div>
        )}
        {canReport && <ReportProblemDialog order={order} available={available} report={report} />}
      </CardContent>
    </Card>
  );
}
