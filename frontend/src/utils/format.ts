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

export function formatCylinderMap(map: Record<string, number> | undefined | null): string {
  if (!map || Object.keys(map).length === 0) return "—";
  return Object.entries(map)
    .filter(([, qty]) => qty > 0)
    .map(([type, qty]) => `${qty} × ${type}kg`)
    .join(", ") || "—";
}

export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
