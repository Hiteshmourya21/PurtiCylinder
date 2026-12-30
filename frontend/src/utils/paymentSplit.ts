import type { OrderSettlement } from "@/types";

export type MoneyMethod = OrderSettlement["method"];

export const MONEY_METHODS: { value: MoneyMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
];

/** What was typed for each way of paying. Empty text means nothing. */
export type SplitAmounts = Record<MoneyMethod, string>;

export const NOTHING_PAID: SplitAmounts = { cash: "", upi: "", card: "" };

/** Sums of paise drift (0.1 + 0.2). The backend rounds the same way. */
export const toPaisa = (amount: number) => Math.round(amount * 100) / 100;

export function amountOf(amounts: SplitAmounts, method: MoneyMethod): number {
  return toPaisa(Number(amounts[method]) || 0);
}

export function totalOf(amounts: SplitAmounts): number {
  return toPaisa(MONEY_METHODS.reduce((sum, { value }) => sum + amountOf(amounts, value), 0));
}

export const hasNegative = (amounts: SplitAmounts) => MONEY_METHODS.some(({ value }) => amountOf(amounts, value) < 0);

/** The rows that hold an amount, ready to send. */
export function paymentsOf(amounts: SplitAmounts, receiptNumber: string): OrderSettlement[] {
  return MONEY_METHODS.filter(({ value }) => amountOf(amounts, value) > 0).map(({ value }) => ({
    amount: amountOf(amounts, value),
    method: value,
    receiptNumber: receiptNumber.trim() || undefined,
  }));
}

/** What money did not cover: first from what the customer paid ahead, then udhar, or unpaid without udhar. */
export function splitRest(rest: number, advance: number, hasUdhar: boolean) {
  const fromAdvance = Math.min(Math.max(0, rest), advance);
  const left = toPaisa(Math.max(0, rest) - fromAdvance);
  return { fromAdvance, toUdhar: hasUdhar ? left : 0, unpaid: hasUdhar ? 0 : left };
}
