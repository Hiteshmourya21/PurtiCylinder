// Flattens a generated report into homogeneous rows for the existing
// toCsv() utility (backend/src/common/utils/csv.util.ts) — one metric per
// row, "raw tabular data for further analysis" per the MVP spec, distinct
// from the polished PDF preview.

import { MetricComparison } from './comparison.util';
import { BusinessReport, CustomerReport, AgentReport } from './report.types';

function metricRow(metric: string, m: MetricComparison) {
  return {
    Metric: metric,
    Current: m.current,
    Previous: m.previous ?? '',
    'Change %': m.changePct != null ? m.changePct.toFixed(1) : '',
  };
}

function insightRows(insights: { type: string; severity: string; message: string }[]) {
  return insights.map((i) => ({
    Metric: `Insight: ${i.type}`,
    Current: i.severity,
    Previous: '',
    'Change %': i.message,
  }));
}

export function businessReportToCsvRows(report: BusinessReport): Record<string, unknown>[] {
  return [
    metricRow('Orders', report.sales.orders),
    metricRow('Revenue', report.sales.revenue),
    metricRow('Cylinders Ordered', report.sales.cylindersOrdered),
    metricRow('New Customers', report.customers.newCustomers),
    metricRow('Outstanding Udhar (net change)', report.payments.netUdharChange),
    {
      Metric: 'Outstanding Udhar (now)',
      Current: report.payments.outstandingUdharNow,
      Previous: '',
      'Change %': '',
    },
    { Metric: 'Active Customers', Current: report.customers.activeCustomers, Previous: '', 'Change %': '' },
    {
      Metric: 'Inactive Customers',
      Current: report.customers.inactiveCustomers.length,
      Previous: '',
      'Change %': '',
    },
    {
      Metric: 'Low Stock Cylinder Types',
      Current: report.inventory.lowStock.length,
      Previous: '',
      'Change %': '',
    },
    ...(report.delivery.performance
      ? [
          {
            Metric: 'Delivery Delayed Rate %',
            Current: report.delivery.performance.delayedRate,
            Previous: '',
            'Change %': '',
          },
          {
            Metric: 'Delivery Reassignment Rate %',
            Current: report.delivery.performance.reassignmentRate,
            Previous: '',
            'Change %': '',
          },
        ]
      : []),
    ...(report.inventory.adjustments
      ? [
          {
            Metric: 'Inventory Adjustments',
            Current: report.inventory.adjustments.totalAdjustments,
            Previous: '',
            'Change %': '',
          },
        ]
      : []),
    ...insightRows(report.insights),
  ];
}

export function customerReportToCsvRows(report: CustomerReport): Record<string, unknown>[] {
  return [
    metricRow('Orders', report.orders.total),
    metricRow('Cylinders', report.orders.cylinders),
    metricRow('Avg Cylinders / Order', report.orders.avgCylindersPerOrder),
    metricRow('Outstanding Udhar (net change)', report.financial.netUdharChange),
    { Metric: 'Total Billed', Current: report.financial.totalBilled, Previous: '', 'Change %': '' },
    { Metric: 'Total Collected', Current: report.financial.totalCollected, Previous: '', 'Change %': '' },
    {
      Metric: 'Outstanding Udhar (now)',
      Current: report.financial.outstandingUdhar,
      Previous: '',
      'Change %': '',
    },
    { Metric: 'Delivered', Current: report.delivery.completed, Previous: '', 'Change %': '' },
    { Metric: 'Partial', Current: report.delivery.partial, Previous: '', 'Change %': '' },
    { Metric: 'Cancelled', Current: report.delivery.cancelled, Previous: '', 'Change %': '' },
    {
      Metric: 'Preferred Cylinder Type',
      Current: report.orderingPattern.preferredCylinderType ?? '',
      Previous: '',
      'Change %': '',
    },
    {
      Metric: 'Avg Ordering Interval (days)',
      Current: report.orderingPattern.avgIntervalDays ?? '',
      Previous: '',
      'Change %': '',
    },
    ...insightRows(report.insights),
  ];
}

export function agentReportToCsvRows(report: AgentReport): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [
    metricRow('Orders Assigned', report.delivery.ordersAssigned),
    metricRow('Cylinders Delivered', report.delivery.cylindersDelivered),
    metricRow('Completion Rate %', report.delivery.completionRate),
    { Metric: 'Delivered', Current: report.delivery.completed, Previous: '', 'Change %': '' },
    { Metric: 'Partial', Current: report.delivery.partial, Previous: '', 'Change %': '' },
    { Metric: 'Cancelled', Current: report.delivery.cancelled, Previous: '', 'Change %': '' },
    { Metric: 'Total Collected', Current: report.delivery.totalCollected, Previous: '', 'Change %': '' },
  ];
  if (report.attendance) {
    rows.push(
      { Metric: 'Days Present', Current: report.attendance.daysPresent, Previous: '', 'Change %': '' },
      {
        Metric: 'Attendance Rate %',
        Current: report.attendance.attendanceRate,
        Previous: '',
        'Change %': '',
      },
      {
        Metric: 'Working Minutes',
        Current: report.attendance.totalWorkingMinutes,
        Previous: '',
        'Change %': '',
      },
    );
  }
  for (const target of report.targets) {
    rows.push({
      Metric: `Target: ${target.metricKey}`,
      Current: target.actualValue,
      Previous: target.targetValue,
      'Change %': `${target.achievementPercent}% achieved`,
    });
  }
  rows.push(...insightRows(report.insights));
  return rows;
}
