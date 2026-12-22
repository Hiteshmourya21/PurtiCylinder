import type { DateRange } from "@/components/DateRangeFilter";
import { API_URLS } from "@/config/apiUrls";

/** Sends the exact start and end of this phone's days; the server runs in UTC. */
export function periodStatementUrl(customerId: string, { from, to }: DateRange): string {
  const query = new URLSearchParams({
    from: new Date(`${from}T00:00:00`).toISOString(),
    to: new Date(`${to}T23:59:59.999`).toISOString(),
  });
  return `${API_URLS.ledger.periodStatement(customerId)}?${query}`;
}
