import { AppException } from '../exceptions/app.exception';

/** Cylinders by size, such as { "14.2": 5 }. */
export type Quantities = Record<string, number>;

/** What a person typed: whole numbers, none below zero, and at least one cylinder. Zeros are left out. */
export function cleanQuantities(raw: Record<string, unknown> | undefined): Quantities {
  const entries = Object.entries(raw ?? {}).filter(([, quantity]) => quantity !== 0);
  if (
    entries.length === 0 ||
    entries.some(([, quantity]) => !Number.isInteger(quantity) || Number(quantity) < 0)
  ) {
    throw new AppException('INVALID_CYLINDER_QUANTITY', 'Enter cylinder counts as whole numbers.');
  }
  return Object.fromEntries(entries) as Quantities;
}

export const negateQuantities = (quantities: Quantities): Quantities =>
  Object.fromEntries(Object.entries(quantities).map(([type, quantity]) => [type, -quantity]));

export function addQuantities(...maps: (Quantities | null | undefined)[]): Quantities {
  const sum: Quantities = {};
  for (const map of maps) {
    for (const [type, quantity] of Object.entries(map ?? {})) sum[type] = (sum[type] ?? 0) + quantity;
  }
  return sum;
}

export const countCylinders = (quantities: Quantities | null | undefined): number =>
  Object.values(quantities ?? {}).reduce((sum, quantity) => sum + quantity, 0);
