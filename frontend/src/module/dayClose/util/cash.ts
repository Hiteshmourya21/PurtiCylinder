/** Compared in paise, because sums of rupees can drift by a fraction. */
export function cashDifference(received: number, expected: number): number {
  return Math.round((received - expected) * 100) / 100;
}
