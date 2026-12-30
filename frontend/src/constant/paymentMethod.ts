import type { PaymentMethod } from "@/types";

// English keys: translate them where they are shown.
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  credit: "Credit (Udhar)",
  advance: "Advance",
};
