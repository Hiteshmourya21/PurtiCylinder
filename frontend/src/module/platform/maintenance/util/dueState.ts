const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();

// Whole calendar days until a date. Negative once it has passed.
export function daysUntil(dueAt: string, now = new Date()): number {
  return Math.round((startOfDay(new Date(dueAt)) - startOfDay(now)) / DAY_MS);
}
