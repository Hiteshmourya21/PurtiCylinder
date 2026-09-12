// A `to` filter value like "2026-09-12" (from a plain <input type="date">)
// parses as midnight UTC at the *start* of that day — used bare as a $lte
// bound, it silently excludes every record from that day, which is why
// "filter by date" looked broken for anything happening today. Normalize
// `from` to the start of its day and `to` to the end of its day so both
// bounds are inclusive of the whole calendar day the caller meant.
export function normalizeDateRange(from?: string, to?: string): { $gte?: Date; $lte?: Date } | undefined {
  if (!from && !to) return undefined;
  const range: { $gte?: Date; $lte?: Date } = {};
  if (from) {
    const start = new Date(from);
    start.setHours(0, 0, 0, 0);
    range.$gte = start;
  }
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return range;
}
