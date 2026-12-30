"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useCylinderProblemsApi,
  useReportCylinderProblemApi,
} from "@/hooks/api/cylinderProblems/useCylinderProblemsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order } from "@/types";
import { canStillReport } from "../util";
import { ProblemDecision } from "./ProblemDecision";
import { ProblemSummary } from "./ProblemSummary";
import { ReportProblemDialog } from "./ReportProblemDialog";

/** The office's side, on an order. It can also enter what a customer said on the phone. */
export function OrderProblemsCard({ order }: { order: Order }) {
  const { t } = useTranslation();
  const { data } = useCylinderProblemsApi({ orderId: order._id });
  const report = useReportCylinderProblemApi();
  if (!data) return null;
  const available = canStillReport(order, data.data);
  if (data.data.length === 0 && Object.keys(available).length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Faulty cylinders")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.data.length > 0 && (
          <div className="divide-y">
            {data.data.map((problem) => (
              <ProblemSummary key={problem._id} problem={problem}>
                {problem.status === "assigned" && problem.otp && (
                  <p className="text-sm">
                    {t("Customer's OTP")}: <b className="tracking-widest">{problem.otp}</b>
                  </p>
                )}
                <ProblemDecision problem={problem} />
              </ProblemSummary>
            ))}
          </div>
        )}
        {Object.keys(available).length > 0 && (
          <ReportProblemDialog order={order} available={available} report={report} />
        )}
      </CardContent>
    </Card>
  );
}
