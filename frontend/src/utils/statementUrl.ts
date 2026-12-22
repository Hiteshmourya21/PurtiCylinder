import type { DateRange } from "@/components/DateRangeFilter";
import { API_URLS } from "@/config/apiUrls";

/** The exact start and end of this phone's days; the server runs in UTC. */
export function exactPeriod({ from, to }: DateRange): DateRange {
  return {
    from: new Date(`${from}T00:00:00`).toISOString(),
    to: new Date(`${to}T23:59:59.999`).toISOString(),
  };
}

export function periodStatementUrl(customerId: string, range: DateRange): string {
  const query = new URLSearchParams({ ...exactPeriod(range) });
  return `${API_URLS.ledger.periodStatement(customerId)}?${query}`;
}
