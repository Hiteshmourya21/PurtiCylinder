import type { FailedVisitReason } from "@/types";

export const FAILED_VISIT_LABEL: Record<FailedVisitReason, string> = {
  not_home: "Nobody was at home",
  refused: "The customer did not want it",
  wrong_address: "The address was wrong",
  no_money: "The customer had no money",
  other: "Another reason",
};
