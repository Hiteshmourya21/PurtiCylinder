export type Role = "platform_admin" | "admin" | "delivery_agent" | "consumer";

export type Locale = "en" | "hi";

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  agency: string | null;
  phone?: string;
  address?: string;
  udharLimit?: number | null;
  udharBalanceCache?: number;
  locale: Locale;
  isActive: boolean;
}

// The shape every backend error response takes (see backend's AllExceptionsFilter).
export interface ApiErrorBody {
  success: false;
  code: string;
  message: string;
  errors?: unknown[];
}

export interface AgencyConfiguration {
  agency: { id: string; name: string; subscriptionStatus: "active" | "suspended" };
  businessConfig: {
    cylinderTypes: string[];
    pricingMode: "per-type" | "flat";
    defaultCylinderPrices: Record<string, number>;
    defaultUdharLimit: number;
    currency: string;
    defaultLocale: Locale;
  };
  plan: { name: string; slug: string } | null;
  limits: Record<string, number>;
  features: Record<string, boolean>;
}
