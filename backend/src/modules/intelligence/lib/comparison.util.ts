// The comparison engine — one small pure function, reused by every report
// type instead of each recomputing its own % delta (generalizes the
// pctChange helper already inlined in AnalyticsService.getPeriodComparison).

export type ComparisonDirection = 'increase' | 'decrease' | 'unchanged' | 'insufficient_data';

export interface MetricComparison {
  current: number;
  previous: number | null;
  changePct: number | null;
  direction: ComparisonDirection;
}

const UNCHANGED_THRESHOLD_PCT = 0.5; // below this magnitude reads as noise, not a real move

export function compareMetric(current: number, previous: number | null): MetricComparison {
  if (previous == null) {
    return { current, previous: null, changePct: null, direction: 'insufficient_data' };
  }
  if (previous === 0) {
    if (current === 0) return { current, previous, changePct: 0, direction: 'unchanged' };
    // No baseline to compute a percentage against — real growth, but "up
    // from zero" isn't a meaningful multiplier.
    return { current, previous, changePct: null, direction: 'increase' };
  }

  const changePct = ((current - previous) / previous) * 100;
  let direction: ComparisonDirection = 'unchanged';
  if (changePct > UNCHANGED_THRESHOLD_PCT) direction = 'increase';
  else if (changePct < -UNCHANGED_THRESHOLD_PCT) direction = 'decrease';

  return { current, previous, changePct, direction };
}

/** [from, to) range immediately preceding `from`, same length — "previous equivalent period". */
export function previousEquivalentRange(from: Date, to: Date): { from: Date; to: Date } {
  const spanMs = to.getTime() - from.getTime();
  const previousTo = new Date(from.getTime() - 1);
  const previousFrom = new Date(previousTo.getTime() - spanMs);
  return { from: previousFrom, to: previousTo };
}
