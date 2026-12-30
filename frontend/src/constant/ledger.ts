import type { LedgerEntryType } from "@/types";

// English keys: translate them where they are shown.
export const LEDGER_ENTRY_LABEL: Record<LedgerEntryType, string> = {
  udhar_given: "Udhar Given",
  payment_received: "Payment Received",
  order_credit_charge: "Order (Credit)",
  advance_used: "Order paid from advance",
  adjustment: "Adjustment",
};
