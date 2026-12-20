/** What an agent still has to load for their stops, per cylinder size. */
export function missingOnTruck(
  loaded: Record<string, number>,
  needed: Record<string, number>,
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(needed)
      .map(([type, count]) => [type, count - (loaded[type] ?? 0)] as const)
      .filter(([, count]) => count > 0),
  );
}
