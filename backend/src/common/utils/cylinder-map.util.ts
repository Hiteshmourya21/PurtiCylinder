// Mongoose stores per-cylinder-type quantities as a Map<string, number>
// (keyed by the agency's configured cylinder types, e.g. "14.2", "19", "5").
// These helpers convert cleanly to/from plain objects for API payloads.

export function mapToObject(map: Map<string, number> | undefined | null): Record<string, number> {
  if (!map) return {};
  return Object.fromEntries(map);
}

export function objectToMap(obj: Record<string, number> | undefined | null): Map<string, number> {
  return new Map(Object.entries(obj ?? {}));
}

export function sumMapValues(map: Map<string, number> | Record<string, number> | undefined | null): number {
  if (!map) return 0;
  const values = map instanceof Map ? Array.from(map.values()) : Object.values(map);
  return values.reduce((total, value) => total + (value || 0), 0);
}
