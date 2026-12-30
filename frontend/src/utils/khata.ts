import { formatMoney } from "./format";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Below zero the agency holds the customer's money. A minus sign says that to nobody. */
export function formatBalance(t: Translate, balance: number): string {
  return balance < 0 ? t("{{amount}} advance", { amount: formatMoney(-balance) }) : formatMoney(balance);
}

/** For a card that shows what a customer owes, or has paid ahead. */
export function balanceCard(t: Translate, balance: number) {
  return {
    label: t(balance < 0 ? "Advance paid" : "Udhar Balance"),
    value: formatMoney(Math.abs(balance)),
    tone: balance > 0 ? ("destructive" as const) : balance < 0 ? ("success" as const) : ("default" as const),
  };
}
