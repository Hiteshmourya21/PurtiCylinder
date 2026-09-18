// Deterministic stock-out prediction — moving-average daily consumption
// (quantity ordered per cylinder type over the report's own period, divided
// by the number of days in it) projected against current filled stock. No
// ML, no external forecasting service — a plain reorder-threshold model,
// per the MVP's explicit "descriptive + diagnostic, not predictive ML"
// boundary (see the Intelligence Pro product spec §13).

import { GeneratedInsight } from './insight-rules';

export interface StockOutRisk {
  cylinderType: string;
  currentStock: number;
  avgDailyConsumption: number;
  daysUntilStockout: number | null; // null = no measurable consumption this period, can't project
}

const CRITICAL_DAYS = 3;
const WARNING_DAYS = 7;

export function computeStockOutRisk(
  currentStockByType: Record<string, number>,
  demandByType: Record<string, number>,
  periodDays: number,
): StockOutRisk[] {
  const types = new Set([...Object.keys(currentStockByType), ...Object.keys(demandByType)]);
  const risks: StockOutRisk[] = [];

  for (const cylinderType of types) {
    const currentStock = currentStockByType[cylinderType] ?? 0;
    const avgDailyConsumption = periodDays > 0 ? (demandByType[cylinderType] ?? 0) / periodDays : 0;
    const daysUntilStockout = avgDailyConsumption > 0 ? currentStock / avgDailyConsumption : null;
    risks.push({ cylinderType, currentStock, avgDailyConsumption, daysUntilStockout });
  }

  return risks.sort((a, b) => (a.daysUntilStockout ?? Infinity) - (b.daysUntilStockout ?? Infinity));
}

export function stockOutInsights(risks: StockOutRisk[]): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];
  for (const risk of risks) {
    if (risk.daysUntilStockout == null) continue;
    if (risk.daysUntilStockout <= CRITICAL_DAYS) {
      insights.push({
        type: 'stock_out_risk',
        severity: 'critical',
        message: `${risk.cylinderType}kg cylinders will run out in about ${Math.max(0, Math.round(risk.daysUntilStockout))} day(s) at the current rate of demand.`,
        recommendedAction: 'Plan an urgent factory-in / restock.',
      });
    } else if (risk.daysUntilStockout <= WARNING_DAYS) {
      insights.push({
        type: 'stock_out_risk',
        severity: 'warning',
        message: `${risk.cylinderType}kg cylinders are projected to run out in about ${Math.round(risk.daysUntilStockout)} days at the current rate of demand.`,
        recommendedAction: 'Plan a restock soon.',
      });
    }
  }
  return insights;
}
