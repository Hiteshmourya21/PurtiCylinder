import type { PickupRequest } from "@/types";

// Hardcoded to INR/en-IN for now (the target market) — once multi-currency
// agencies matter, read `agency.config.currency` from useAgencyConfigurationApi
// and pass it through here instead.
const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number): string {
  return currencyFormatter.format(amount || 0);
}

// A customer never sees a filled/empty split — just "how many cylinders do I
// have" — so wherever we show a customer's own count, sum the two
// backend-tracked fields into one map first (see backend.md's note on
// consumer.emptyInventory).
export function sumCylinderMaps(
  ...maps: (Record<string, number> | undefined | null)[]
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const map of maps) {
    for (const [type, qty] of Object.entries(map ?? {})) {
      result[type] = (result[type] ?? 0) + qty;
    }
  }
  return result;
}

export function formatCylinderMap(map: Record<string, number> | undefined | null): string {
  if (!map || Object.keys(map).length === 0) return "—";
  return Object.entries(map)
    .filter(([, qty]) => qty > 0)
    .map(([type, qty]) => `${qty} × ${type}kg`)
    .join(", ") || "—";
}

/** What was handed over, or what was asked. Older requests name only the sizes. */
export function pickupQuantityText(request: PickupRequest): string {
  if (request.status === "approved") return formatCylinderMap(request.collectedQuantities);
  if (Object.keys(request.requestedQuantities ?? {}).length > 0) return formatCylinderMap(request.requestedQuantities);
  return request.cylinderTypes.map((type) => `${type}kg`).join(", ");
}

export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatTime(value: string | Date): string {
  return new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function formatDateTime(value: string | Date): string {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(value: string | Date): string {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Many API responses populate a ref field with `{_id, name, ...}` but a
// freshly-created document only has the bare id string — these helpers work
// with either shape so components don't need to special-case it.
export function refName(
  ref: (string | { name?: string; _id: string }) | null | undefined,
  fallback = "—",
): string {
  if (!ref) return fallback;
  if (typeof ref === "string") return fallback;
  return ref.name ?? fallback;
}

export function refId(ref: (string | { _id: string }) | null | undefined): string | null {
  if (!ref) return null;
  return typeof ref === "string" ? ref : ref._id;
}

export function refField<T extends string | number | boolean | object>(
  ref: (string | { [key: string]: unknown; _id: string }) | null | undefined,
  field: string,
): T | undefined {
  if (!ref || typeof ref === "string") return undefined;
  return ref[field] as T | undefined;
}

// A manager-gated mutation (place/assign/cancel/verify order, adjust
// inventory, edit a profile, ...) returns this shape instead of its normal
// result when the manager's permission has 2-step verification on — the
// request was queued for admin approval rather than actually performed.
export function isPendingManagerAction(value: unknown): value is { pending: true; pendingActionId: string } {
  return typeof value === "object" && value !== null && (value as { pending?: unknown }).pending === true;
}

/** Null for the stand-in address of a customer who was imported without an email. */
export function realEmail(email: string | null | undefined): string | null {
  return email && !email.endsWith(".invalid") ? email : null;
}
