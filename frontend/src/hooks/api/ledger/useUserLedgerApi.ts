import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { LedgerStatement } from "@/types";

export function useUserLedgerStatementApi(customerId: string | undefined) {
  return useApiQuery<LedgerStatement>(["user", "ledger", "statement", customerId], API_URLS.ledger.statement(customerId ?? ""), {
    enabled: !!customerId,
  });
}
