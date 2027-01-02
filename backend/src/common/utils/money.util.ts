/** Sums of paise-level amounts drift (0.1 + 0.2), and a khata must not. */
export const toPaisa = (amount: number): number => Math.round(amount * 100) / 100;
