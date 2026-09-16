"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { FileBarChart } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import {
  useBusinessReportApi,
  useCustomerReportApi,
  useAgentReportApi,
  reportExportUrl,
} from "@/hooks/api/intelligence/useIntelligenceApi";
import type { DateRange } from "@/components/DateRangeFilter";
import { PeriodCompareControls } from "./PeriodCompareControls";
import { ReportExportButtons, REPORT_PRINT_AREA_ID } from "./ReportExportButtons";
import { BusinessReportView } from "./BusinessReportView";
import { CustomerReportView } from "./CustomerReportView";
import { AgentReportView } from "./AgentReportView";

type ReportType = "business" | "customer" | "agent";

export function ReportGenerator() {
  const { t } = useTranslation();
  const [reportType, setReportType] = useState<ReportType>("business");
  const [entityId, setEntityId] = useState<string>("");
  const [range, setRange] = useState<DateRange | null>(null);
  const [compare, setCompare] = useState(true);
  const [submitted, setSubmitted] = useState<{ type: ReportType; entityId: string; range: DateRange | null; compare: boolean } | null>(null);

  // Small-agency scale (matches the rest of the app's unpaginated dropdown
  // lists) — fetched unconditionally rather than gating on reportType, since
  // useUsersListApi doesn't expose an `enabled` passthrough.
  const { data: customers } = useUsersListApi("consumer", { limit: 200 });
  const { data: agents } = useUsersListApi("delivery_agent", { limit: 200 });

  const businessQuery = useBusinessReportApi(
    { from: submitted?.range?.from, to: submitted?.range?.to, compare: submitted?.compare ?? true },
    { enabled: submitted?.type === "business" },
  );
  const customerQuery = useCustomerReportApi(
    submitted?.type === "customer" ? submitted.entityId : null,
    { from: submitted?.range?.from, to: submitted?.range?.to, compare: submitted?.compare ?? true },
  );
  const agentQuery = useAgentReportApi(
    submitted?.type === "agent" ? submitted.entityId : null,
    { from: submitted?.range?.from, to: submitted?.range?.to, compare: submitted?.compare ?? true },
  );

  function handleGenerate() {
    setSubmitted({ type: reportType, entityId, range, compare });
  }

  const canGenerate = reportType === "business" || !!entityId;
  const activeQuery = submitted?.type === "business" ? businessQuery : submitted?.type === "customer" ? customerQuery : submitted?.type === "agent" ? agentQuery : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Generate Report")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{t("Report Type")}</label>
              <Select
                value={reportType}
                onValueChange={(v) => {
                  setReportType(v as ReportType);
                  setEntityId("");
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="business">{t("Business")}</SelectItem>
                  <SelectItem value="customer">{t("Customer")}</SelectItem>
                  <SelectItem value="agent">{t("Delivery Agent")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {reportType === "customer" && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t("Customer")}</label>
                <Select value={entityId} onValueChange={setEntityId}>
                  <SelectTrigger className="w-56">
                    <SelectValue placeholder={t("Select a customer")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(customers?.data ?? []).map((c) => (
                      <SelectItem key={c._id} value={c._id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {reportType === "agent" && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">{t("Delivery Agent")}</label>
                <Select value={entityId} onValueChange={setEntityId}>
                  <SelectTrigger className="w-56">
                    <SelectValue placeholder={t("Select an agent")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(agents?.data ?? []).map((a) => (
                      <SelectItem key={a._id} value={a._id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <PeriodCompareControls onRangeChange={setRange} compare={compare} onCompareChange={setCompare} />

          <Button onClick={handleGenerate} disabled={!canGenerate}>
            {t("Generate Report")}
          </Button>
        </CardContent>
      </Card>

      {submitted && (
        <div className="space-y-4">
          {activeQuery?.isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : !activeQuery?.data ? (
            <EmptyState icon={FileBarChart} title={t("Could not generate this report")} />
          ) : (
            <>
              <div className="flex justify-end">
                <ReportExportButtons
                  csvUrl={reportExportUrl(submitted.type, {
                    from: submitted.range?.from,
                    to: submitted.range?.to,
                    compare: submitted.compare,
                    customerId: submitted.type === "customer" ? submitted.entityId : undefined,
                    agentId: submitted.type === "agent" ? submitted.entityId : undefined,
                  })}
                  csvFilename={`${submitted.type}-report.csv`}
                  printTitle={t("Intelligence Report")}
                />
              </div>
              <div id={REPORT_PRINT_AREA_ID}>
                {submitted.type === "business" && businessQuery.data && <BusinessReportView report={businessQuery.data} />}
                {submitted.type === "customer" && customerQuery.data && <CustomerReportView report={customerQuery.data} />}
                {submitted.type === "agent" && agentQuery.data && <AgentReportView report={agentQuery.data} />}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
