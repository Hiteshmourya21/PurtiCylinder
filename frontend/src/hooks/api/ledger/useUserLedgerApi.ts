import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { DateRange } from "@/components/DateRangeFilter";
import type { LedgerStatement, PeriodStatement } from "@/types";
import { periodStatementUrl } from "@/utils/statementUrl";

export function useUserLedgerStatementApi(customerId: string | undefined) {
  return useApiQuery<LedgerStatement>(["user", "ledger", "statement", customerId], API_URLS.ledger.statement(customerId ?? ""), {
    enabled: !!customerId,
  });
}

/** The printable statement. Under the statement's key, so a new entry refreshes it too. */
export function useUserPeriodStatementApi(customerId: string, range: DateRange, enabled: boolean) {
  return useApiQuery<PeriodStatement>(
    ["user", "ledger", "statement", customerId, range.from, range.to],
    periodStatementUrl(customerId, range),
    { enabled },
  );
}
