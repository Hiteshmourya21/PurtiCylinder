const IST_OFFSET_MS = 330 * 60 * 1000;

/** The calendar day in India, as YYYY-MM-DD. The server itself usually runs on UTC. */
export function indiaDate(at: Date = new Date()): string {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The moment an Indian calendar day starts. */
export function indiaDayStart(date: string): Date {
  return new Date(`${date}T00:00:00+05:30`);
}

export function nextDate(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}
