import { indiaDate } from '../../../common/utils/india-date.util';

const DAY_MS = 86_400_000;

/** A gap needs two deliveries, and one gap alone is a coincidence. */
const MIN_DELIVERIES = 3;
/** The last 5 deliveries: older ones may be from a different season or a smaller business. */
export const DELIVERIES_COUNTED = 5;
/** Shown from this many days before the usual date, so there is time to call. */
const DAYS_AHEAD = 3;
/** Someone this late has most likely changed supplier or closed, and would hide the real ones. */
const MAX_DAYS_LATE = 60;

export interface RefillEstimate {
  lastDeliveredAt: Date;
  usualGapDays: number;
  /** Negative: the usual date is still ahead. */
  daysLate: number;
}

const dayNumber = (date: Date) => Math.round(Date.parse(indiaDate(date)) / DAY_MS);

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Null when the customer has no clear pattern yet, or isn't due now. `deliveries` in any order. */
export function estimateRefill(deliveries: Date[], now: Date): RefillEstimate | null {
  // Two deliveries on one day are one refill.
  const days = [...new Set(deliveries.map(dayNumber))].sort((a, b) => b - a).slice(0, DELIVERIES_COUNTED);
  if (days.length < MIN_DELIVERIES) return null;

  const usualGapDays = Math.round(median(days.slice(1).map((day, index) => days[index] - day)));
  const daysLate = dayNumber(now) - (days[0] + usualGapDays);
  // The usual gap must have some meaning: a customer supplied every day is always "due".
  const daysAhead = Math.min(DAYS_AHEAD, Math.floor(usualGapDays / 2));
  if (daysLate < -daysAhead || daysLate > MAX_DAYS_LATE) return null;

  const lastDeliveredAt = new Date(Math.max(...deliveries.map((date) => date.getTime())));
  return { lastDeliveredAt, usualGapDays, daysLate };
}
