"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";

// The chart library is bigger than most pages. Everything that draws a chart
// is imported from here, so it is downloaded only when a chart is on screen.

const ChartLoading = () => <Skeleton className="h-72 w-full" />;

function ChartFailed() {
  const { t } = useTranslation();
  return (
    <p role="alert" className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
      {t("The chart could not load. Check your internet and open this page again.")}
    </p>
  );
}

// Without this, a lost connection would take the whole page down.
const failed = () => ChartFailed;

const reportCharts = () => import("@/module/reports/component/ReportCharts");

// Next.js wants the options written out in each call.
export const OrdersOverTimeChart = dynamic(() => reportCharts().then((m) => m.OrdersOverTimeChart, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const OrdersByStatusChart = dynamic(() => reportCharts().then((m) => m.OrdersByStatusChart, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const CylinderDemandChart = dynamic(() => reportCharts().then((m) => m.CylinderDemandChart, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const PaymentBreakdownChart = dynamic(() => reportCharts().then((m) => m.PaymentBreakdownChart, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const OrdersByMonthChart = dynamic(() => import("@/module/platform/system/component/OrdersByMonthChart").then((m) => m.OrdersByMonthChart, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const IntelligenceTrendChart = dynamic(() => import("@/module/intelligence/component/IntelligenceTrendChart").then((m) => m.IntelligenceTrendChart, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const CustomerTrends = dynamic(() => import("@/module/customers/component/CustomerTrends").then((m) => m.CustomerTrends, failed), {
  ssr: false,
  loading: ChartLoading,
});
export const AgentPerformance = dynamic(() => import("@/module/deliveryAgents/component/AgentPerformance").then((m) => m.AgentPerformance, failed), {
  ssr: false,
  loading: ChartLoading,
});
