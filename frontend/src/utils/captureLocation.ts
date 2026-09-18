// Best-effort, one-shot location capture — never blocks or rejects the
// caller if geolocation is unavailable/denied. Shared by every "capture a
// single point at the moment of this action" call site (clock-in/out,
// auto-clock-in); NOT the continuous live-tracking watch (see
// LocationSharingToggle for that).
export function captureLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => resolve(null),
      { maximumAge: 30_000, timeout: 5_000 },
    );
  });
}
