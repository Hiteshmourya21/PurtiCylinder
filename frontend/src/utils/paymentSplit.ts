import type { OrderSettlement } from "@/types";

export type MoneyMethod = OrderSettlement["method"];

export const MONEY_METHODS: { value: MoneyMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
];

/** "credit" is the part that goes to the khata: advance first, then udhar. */
export type SplitMethod = MoneyMethod | "credit";

/** What was typed for each way of paying. Empty text means nothing. */
export type SplitAmounts = Record<SplitMethod, string>;

export const NOTHING_PAID: SplitAmounts = { cash: "", upi: "", card: "", credit: "" };

const SPLIT_METHODS: SplitMethod[] = [...MONEY_METHODS.map(({ value }) => value), "credit"];

/** Sums of paise drift (0.1 + 0.2). The backend rounds the same way. */
export const toPaisa = (amount: number) => Math.round(amount * 100) / 100;

export function amountOf(amounts: SplitAmounts, method: SplitMethod): number {
  return toPaisa(Number(amounts[method]) || 0);
}

export function totalOf(amounts: SplitAmounts): number {
  return toPaisa(SPLIT_METHODS.reduce((sum, method) => sum + amountOf(amounts, method), 0));
}

export const hasNegative = (amounts: SplitAmounts) => SPLIT_METHODS.some((method) => amountOf(amounts, method) < 0);

/** The money rows that hold an amount, ready to send. */
export function paymentsOf(amounts: SplitAmounts, receiptNumber: string): OrderSettlement[] {
  return MONEY_METHODS.filter(({ value }) => amountOf(amounts, value) > 0).map(({ value }) => ({
    amount: amountOf(amounts, value),
    method: value,
    receiptNumber: receiptNumber.trim() || undefined,
  }));
}

/** An amount for the khata: first from what the customer paid ahead, then udhar, or unpaid without udhar. */
export function splitRest(rest: number, advance: number, hasUdhar: boolean) {
  const fromAdvance = Math.min(Math.max(0, rest), advance);
  const left = toPaisa(Math.max(0, rest) - fromAdvance);
  return { fromAdvance, toUdhar: hasUdhar ? left : 0, unpaid: hasUdhar ? 0 : left };
}
