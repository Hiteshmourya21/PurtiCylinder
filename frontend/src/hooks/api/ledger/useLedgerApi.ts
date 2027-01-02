import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { KhataAmount } from "@/components/KhataAmountDialog";
import type { DateRange } from "@/components/DateRangeFilter";
import type { LedgerStatement, PeriodStatement } from "@/types";
import { periodStatementUrl } from "@/utils/statementUrl";

export function useLedgerStatementApi(customerId: string | undefined) {
  return useApiQuery<LedgerStatement>(
    ["admin", "ledger", "statement", customerId],
    API_URLS.ledger.statement(customerId ?? ""),
    { enabled: !!customerId },
  );
}

export function useGiveUdharApi(customerId: string) {
  return useApiMutation<unknown, { amount: number; note?: string }>({
    method: "POST",
    url: API_URLS.ledger.giveUdhar(customerId),
    invalidateKeys: [["admin", "ledger", "statement", customerId], ["admin", "users", "detail", customerId]],
  });
}

export function useRecordRepaymentApi(customerId: string) {
  return useApiMutation<unknown, KhataAmount>({
    method: "POST",
    url: API_URLS.ledger.recordRepayment(customerId),
    invalidateKeys: [["admin", "ledger", "statement", customerId], ["admin", "users", "detail", customerId]],
  });
}

/** The printable statement. Under the statement's key, so a new entry refreshes it too. */
export function usePeriodStatementApi(customerId: string, range: DateRange, enabled: boolean) {
  return useApiQuery<PeriodStatement>(
    ["admin", "ledger", "statement", customerId, range.from, range.to],
    periodStatementUrl(customerId, range),
    { enabled },
  );
}
