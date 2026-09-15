// Straight-line distance only — deliberately not a road-routing calculation.
// Delivery Pro's proximity features (assisted agent assignment, nearest-drop
// ordering) use this purely as a cheap ranking signal; Google Maps (opened
// client-side via a maps.google.com URL, no Directions API) is what actually
// computes the road route. Extracted from OrdersService.getNearbyOrders,
// which used a private copy of the same formula — see delivery-pro.md.
export interface GeoPoint {
  lat: number;
  lng: number;
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Null distances (agent or destination has no known location) always sort
// last rather than being treated as 0 — "unknown" must never look closer
// than every known distance. Shared by OrdersService.getNearbyOrders (pull:
// unassigned orders near an agent) and getActiveOrdersByProximity (Delivery
// Pro's "nearest drop": an agent's OWN active orders near their location).
export function sortByDistanceKm<T>(items: T[], distanceOf: (item: T) => number | null): T[] {
  return [...items].sort((a, b) => {
    const da = distanceOf(a);
    const db = distanceOf(b);
    if (da == null && db == null) return 0;
    if (da == null) return 1;
    if (db == null) return -1;
    return da - db;
  });
}
