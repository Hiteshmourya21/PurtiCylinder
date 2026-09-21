import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AgentReport, BusinessReport, CustomerReport, InsightAction, InsightStatus, PaginatedResult } from "@/types";

export interface ReportQuery {
  from?: string;
  to?: string;
  compare?: boolean;
}

export function useIntelligenceDashboardApi(range: ReportQuery) {
  const query = buildQuery({ from: range.from, to: range.to, compare: range.compare });
  return useApiQuery<BusinessReport>(
    ["admin", "intelligence", "dashboard", range.from, range.to, range.compare],
    `${API_URLS.intelligence.dashboard()}${query}`,
  );
}

export function useBusinessReportApi(range: ReportQuery, options?: { enabled?: boolean }) {
  const query = buildQuery({ from: range.from, to: range.to, compare: range.compare });
  return useApiQuery<BusinessReport>(
    ["admin", "intelligence", "business-report", range.from, range.to, range.compare],
    `${API_URLS.intelligence.businessReport()}${query}`,
    options,
  );
}

export function useCustomerReportApi(customerId: string | null, range: ReportQuery) {
  const query = buildQuery({ customerId: customerId ?? undefined, from: range.from, to: range.to, compare: range.compare });
  return useApiQuery<CustomerReport>(
    ["admin", "intelligence", "customer-report", customerId, range.from, range.to, range.compare],
    `${API_URLS.intelligence.customerReport()}${query}`,
    { enabled: !!customerId },
  );
}

export function useAgentReportApi(agentId: string | null, range: ReportQuery) {
  const query = buildQuery({ agentId: agentId ?? undefined, from: range.from, to: range.to, compare: range.compare });
  return useApiQuery<AgentReport>(
    ["admin", "intelligence", "agent-report", agentId, range.from, range.to, range.compare],
    `${API_URLS.intelligence.agentReport()}${query}`,
    { enabled: !!agentId },
  );
}

export function useInsightActionsApi(status?: InsightStatus) {
  const query = buildQuery({ status });
  return useApiQuery<PaginatedResult<InsightAction>>(
    ["admin", "intelligence", "actions", status],
    `${API_URLS.intelligence.actions()}${query}`,
  );
}

export function useUpdateInsightActionApi() {
  return useApiMutation<InsightAction, { id: string; status: "dismissed" | "actioned" }>({
    method: "PATCH",
    url: (variables) => API_URLS.intelligence.updateAction(variables.id),
    body: ({ status }) => ({ status }),
    invalidateKeys: [["admin", "intelligence", "actions"]],
  });
}

export function reportExportUrl(
  type: "business" | "customer" | "agent",
  params: { from?: string; to?: string; compare?: boolean; customerId?: string; agentId?: string },
): string {
  const query = buildQuery({ ...params, compare: params.compare });
  if (type === "business") return `${API_URLS.intelligence.businessReportExport()}${query}`;
  if (type === "customer") return `${API_URLS.intelligence.customerReportExport()}${query}`;
  return `${API_URLS.intelligence.agentReportExport()}${query}`;
}
