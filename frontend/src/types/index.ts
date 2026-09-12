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
  cylinderPrices?: Record<string, number>;
  udharLimit?: number | null;
  udharBalanceCache?: number;
  filledInventory?: Record<string, number>;
  emptyInventory?: Record<string, number>;
  locale: Locale;
  isActive: boolean;
  createdAt?: string;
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

export interface Warehouse {
  _id: string;
  agency: string;
  name: string;
  address?: string;
  isDefault: boolean;
  isActive: boolean;
  filledStock: Record<string, number>;
  emptyStock: Record<string, number>;
}

export type OrderStatus =
  | "pending"
  | "assigned"
  | "pickedup"
  | "in-transit"
  | "partial-delivery"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "unpaid" | "partial-paid" | "paid";
export type PaymentMethod = "cash" | "upi" | "card" | "credit";

export interface PaymentHistoryEntry {
  amount: number;
  method: PaymentMethod;
  receiptNumber?: string;
  collectedAt: string;
}

export interface Order {
  _id: string;
  agency: string;
  consumer: string;
  deliveryAgent: string | null;
  sourceWarehouse: string;
  quantity: Record<string, number>;
  originQuantity: Record<string, number>;
  totalAmount: number;
  amountCollected: number;
  amountRemaining: number;
  paymentHistory: PaymentHistoryEntry[];
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  isDone: boolean;
  createdAt: string;
}

export type LedgerEntryType = "udhar_given" | "payment_received" | "order_credit_charge" | "adjustment";

export interface LedgerEntry {
  _id: string;
  agency: string;
  customer: string;
  type: LedgerEntryType;
  amount: number;
  relatedOrder: string | null;
  note?: string;
  createdBy: string;
  balanceAfter: number;
  createdAt: string;
}

export interface LedgerStatement {
  currentBalance: number;
  udharLimit: number | null;
  entries: LedgerEntry[];
}
