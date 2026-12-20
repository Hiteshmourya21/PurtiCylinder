import { AppException } from '../../../common/exceptions/app.exception';

// Rupee notes and coins in use.
export const NOTE_VALUES = [500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

const MAX_OF_ONE_NOTE = 100_000;

/** Adds up a count of notes such as {"500": 10, "100": 3}, dropping the zeros. */
export function countNotes(notes: Record<string, unknown>): { notes: Record<string, number>; total: number } {
  const clean: Record<string, number> = {};
  let total = 0;
  for (const [value, count] of Object.entries(notes)) {
    const known = NOTE_VALUES.some((note) => String(note) === value);
    if (!known || !Number.isInteger(count) || (count as number) < 0 || (count as number) > MAX_OF_ONE_NOTE) {
      throw new AppException(
        'INVALID_NOTE_COUNT',
        'Enter how many of each note there are, as whole numbers.',
      );
    }
    if (count === 0) continue;
    clean[value] = count as number;
    total += Number(value) * (count as number);
  }
  return { notes: clean, total };
}
