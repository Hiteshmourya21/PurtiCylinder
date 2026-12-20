import type { NoteCount } from "@/types";

// Same list as the backend's notes.util.ts. The small ones are coins.
export const NOTE_VALUES = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export function sumNotes(notes: NoteCount): number {
  return Object.entries(notes).reduce((sum, [value, count]) => sum + Number(value) * count, 0);
}

/** Compared in paise, because sums of rupees can drift by a fraction. */
export function cashDifference(counted: number, expected: number): number {
  return Math.round((counted - expected) * 100) / 100;
}
