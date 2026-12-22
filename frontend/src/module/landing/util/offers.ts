import type { AddOn, Plan } from "@/types";
import { formatMoney } from "@/utils/format";

type Translate = (source: string, params?: Record<string, string | number>) => string;

/** GET /public/offers: the plans and add-ons marked "Show on the website" in the platform portal. */
export interface PublicOffers {
  plans: (Pick<Plan, "name" | "price" | "billingPeriod" | "limits" | "features"> & { maintenancePrice: number })[];
  addOns: Pick<AddOn, "name" | "description" | "price" | "billingPeriod">[];
}

export interface OfferCard {
  name: string;
  price: string;
  note?: string;
  points: { text: string; detail?: string }[];
}

/** Used until something is marked for the website, and when the server can't be reached. */
export const FALLBACK_OFFERS: PublicOffers = {
  plans: [
    {
      name: "Free demo",
      price: 0,
      billingPeriod: "monthly",
      maintenancePrice: 0,
      limits: { maxWarehouses: 1, maxDeliveryAgents: 1, maxConsumers: 10, maxOrdersPerMonth: 30 },
      features: { udharManagement: true },
    },
    {
      name: "Growth",
      price: 15000,
      billingPeriod: "one-time",
      maintenancePrice: 3000,
      limits: { maxWarehouses: 5, maxDeliveryAgents: 15, maxConsumers: 1000, maxOrdersPerMonth: 5000 },
      features: { udharManagement: true, analyticsExport: true, whiteLabel: true },
    },
  ],
  addOns: [
    { name: "Delivery Pro", description: "With live tracking", price: 8000, billingPeriod: "annual" },
    { name: "Managing Pro", description: "For managers and attendance", price: 5000, billingPeriod: "annual" },
    { name: "Intelligence Pro", description: "For reports and insights", price: 3000, billingPeriod: "annual" },
  ],
};

function priceText(t: Translate, amount: number, period: Plan["billingPeriod"]): string {
  if (amount === 0) return t("Free, to try it out");
  const price = formatMoney(amount);
  switch (period) {
    case "one-time":
      return t("{{price}}, one time", { price });
    case "annual":
      return t("{{price}} a year", { price });
    case "quarterly":
      return t("{{price}} every 3 months", { price });
    case "monthly":
      return t("{{price}} a month", { price });
  }
}

function limitText(t: Translate, key: string, limit: number | undefined): string | null {
  // Same rule as the backend's isUnlimited().
  const isUnlimited = limit == null || limit === -1;
  const count = isUnlimited ? "" : limit.toLocaleString("en-IN");
  switch (key) {
    case "maxWarehouses":
      return isUnlimited ? t("Any number of godowns") : limit === 1 ? t("1 godown") : t("{{count}} godowns", { count });
    case "maxDeliveryAgents":
      return isUnlimited
        ? t("Any number of delivery agents")
        : limit === 1
          ? t("1 delivery agent")
          : t("{{count}} delivery agents", { count });
    case "maxConsumers":
      return isUnlimited ? t("Any number of customers") : t("{{count}} customers", { count });
    case "maxOrdersPerMonth":
      return isUnlimited ? t("Any number of orders") : t("{{count}} orders a month", { count });
    default:
      return null;
  }
}

const LIMITS = ["maxWarehouses", "maxDeliveryAgents", "maxConsumers", "maxOrdersPerMonth"];

export function toOfferCards(t: Translate, { plans, addOns }: PublicOffers): OfferCard[] {
  const cards: OfferCard[] = plans.map((plan) => ({
    name: t(plan.name),
    price: priceText(t, plan.price, plan.billingPeriod),
    note:
      plan.maintenancePrice > 0
        ? t("{{price}} a year maintenance from the second year", { price: formatMoney(plan.maintenancePrice) })
        : undefined,
    points: [
      ...LIMITS.map((key) => limitText(t, key, plan.limits[key])),
      plan.features.udharManagement && t("Udhar khata"),
      plan.features.analyticsExport && t("Report downloads"),
      plan.features.whiteLabel && t("Your own branding"),
    ]
      .filter((text) => !!text)
      .map((text) => ({ text: text as string })),
  }));
  if (addOns.length > 0) {
    cards.push({
      name: t("Add-ons"),
      price: t("Only for what you use"),
      points: addOns.map((addOn) => ({
        text: addOn.description ? `${t(addOn.name)}: ${t(addOn.description)}` : t(addOn.name),
        detail: priceText(t, addOn.price, addOn.billingPeriod),
      })),
    });
  }
  return cards;
}
