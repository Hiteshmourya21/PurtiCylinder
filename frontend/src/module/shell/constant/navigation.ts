import type { LucideIcon } from "lucide-react";
import { BookOpenCheck, CircleUserRound, History, ChartColumn, ListTodo, Users, Truck, Warehouse, Package, Receipt, Route, Settings, CreditCard, BrainCircuit, UserCog, WalletCards } from "lucide-react";
import type { ManagerPermissionKey } from "@/types";

export interface NavItem {
  label: string; // English literal — passed through t()
  // BottomNav-only: one short word, because a phone tab is about 60px wide.
  shortLabel?: string;
  // Sidebar heading. Items of one group must sit next to each other.
  group?: string;
  href: string;
  icon: LucideIcon;
  // Plan feature key gating this item — hidden when the resolved agency
  // config has this feature off. Omit for anything ungated. With several, any
  // one of them is enough.
  requiresFeature?: string | string[];
  // What to show WHILE the agency config is still loading (features is
  // undefined) — true for a feature most agencies have by default (e.g. a
  // base plan feature like udharManagement), false for an opt-in paid
  // add-on like liveTracking that most agencies won't have. Defaults to
  // true (matches the original single-gate behavior) if omitted.
  featureDefault?: boolean;
  // BottomNav-only: render this item as the raised, emphasized center
  // button instead of a regular tab. Ignored by the sidebar's NavLinks.
  emphasize?: boolean;
  // Warehouse-manager role (2026-09-21) — a manager reuses this whole
  // portal/nav, just scoped down to day-to-day ops; analytics/settings/plan
  // stay admin-only regardless of any permission the manager has been
  // granted. Omit (default false) for anything analytics/settings-shaped.
  managerVisible?: boolean;
  // Shown to a manager only with this permission, because the page refuses
  // them without it.
  managerPermission?: ManagerPermissionKey;
}

export function isOnPlan(item: NavItem, features: Record<string, boolean> | undefined): boolean {
  if (!item.requiresFeature) return true;
  return [item.requiresFeature].flat().some((key) => features?.[key] ?? item.featureDefault ?? true);
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { group: "Workspace", label: "Today", href: "/admin/dashboard", icon: ListTodo, managerVisible: true },
  { group: "Operations", label: "Orders", href: "/admin/orders", icon: Package, managerVisible: true },
  {
    group: "Operations",
    label: "Dispatch",
    href: "/admin/dispatch",
    icon: Route,
    requiresFeature: ["deliveryPro", "liveTracking"],
    featureDefault: false,
    managerVisible: true,
    managerPermission: "assignOrder",
  },
  { group: "Operations", label: "Stock", href: "/admin/warehouses", icon: Warehouse, managerVisible: true },
  { group: "Operations", label: "Day close", href: "/admin/day-close", icon: BookOpenCheck },
  {
    group: "Customers and money",
    label: "Customers",
    href: "/admin/customers",
    icon: Users,
    managerVisible: true,
  },
  { group: "Customers and money", label: "Payments", href: "/admin/transactions", icon: Receipt },
  { group: "Customers and money", label: "Money history", href: "/admin/money-history", icon: History },
  { group: "Customers and money", label: "Expenses", href: "/admin/expenses", icon: WalletCards },
  { group: "Team", label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck, managerVisible: true },
  // Admin-only, deliberately not managerVisible — a manager never manages
  // other managers, regardless of any permission granted. Gated on
  // managingPro since the whole role is that add-on's — see featureGating.md.
  { group: "Team", label: "Managers", href: "/admin/managers", icon: UserCog, requiresFeature: "managingPro" },
  { group: "Insight", label: "Reports", href: "/admin/reports", icon: ChartColumn },
  {
    group: "Insight",
    label: "Intelligence",
    href: "/admin/intelligence",
    icon: BrainCircuit,
    requiresFeature: "intelligencePro",
    featureDefault: false,
  },
  { group: "Setup", label: "Settings", href: "/admin/settings", icon: Settings },
  { group: "Setup", label: "My account", href: "/admin/account", icon: CircleUserRound, managerVisible: true },
  { group: "Setup", label: "My Plan", href: "/admin/plan", icon: CreditCard },
];

// The 4 highest-frequency admin actions, shown as the mobile bottom tab bar
// (+ a 5th "Menu" tab, added by BottomNav itself, opening the full sidebar
// above for everything else) — Today in the center slot, raised.
export const ADMIN_BOTTOM_NAV_ITEMS: NavItem[] = [
  { label: "Orders", href: "/admin/orders", icon: Package },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Today", href: "/admin/dashboard", icon: ListTodo, emphasize: true },
  { label: "Delivery Agents", shortLabel: "Agents", href: "/admin/delivery-agents", icon: Truck },
];
