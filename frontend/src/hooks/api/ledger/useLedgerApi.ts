import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { LedgerStatement } from "@/types";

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
  return useApiMutation<unknown, { amount: number; note?: string }>({
    method: "POST",
    url: API_URLS.ledger.recordRepayment(customerId),
    invalidateKeys: [["admin", "ledger", "statement", customerId], ["admin", "users", "detail", customerId]],
  });
}
