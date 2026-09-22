import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Users, Truck, Warehouse, Package, Receipt, MapPinned, Settings, Zap, CreditCard, BrainCircuit, ListChecks, UserCog } from "lucide-react";

export interface NavItem {
  label: string; // English literal — passed through t()
  href: string;
  icon: LucideIcon;
  // Plan feature key gating this item — hidden when the resolved agency
  // config has this feature off. Omit for anything ungated.
  requiresFeature?: string;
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
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Action Center", href: "/admin/actions", icon: Zap, managerVisible: true },
  { label: "Orders", href: "/admin/orders", icon: Package, managerVisible: true },
  { label: "Customers", href: "/admin/customers", icon: Users, managerVisible: true },
  { label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck, managerVisible: true },
  { label: "Warehouses", href: "/admin/warehouses", icon: Warehouse, managerVisible: true },
  // Admin-only, deliberately not managerVisible — a manager never manages
  // other managers, regardless of any permission granted. Gated on
  // managingPro since the whole role is that add-on's — see featureGating.md.
  { label: "Managers", href: "/admin/managers", icon: UserCog, requiresFeature: "managingPro" },
  { label: "Transactions", href: "/admin/transactions", icon: Receipt },
  {
    label: "Live Tracking",
    href: "/admin/tracking",
    icon: MapPinned,
    requiresFeature: "liveTracking",
    featureDefault: false,
  },
  {
    label: "Delivery Ops",
    href: "/admin/delivery-ops",
    icon: ListChecks,
    requiresFeature: "deliveryPro",
    featureDefault: false,
  },
  {
    label: "Intelligence",
    href: "/admin/intelligence",
    icon: BrainCircuit,
    requiresFeature: "intelligencePro",
    featureDefault: false,
  },
  { label: "Settings", href: "/admin/settings", icon: Settings },
  { label: "My Plan", href: "/admin/plan", icon: CreditCard },
];

// The 4 highest-frequency admin actions, shown as the mobile bottom tab bar
// (+ a 5th "Menu" tab, added by BottomNav itself, opening the full sidebar
// above for everything else) — Action Center in the center slot, raised.
export const ADMIN_BOTTOM_NAV_ITEMS: NavItem[] = [
  { label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Action Center", href: "/admin/actions", icon: Zap, emphasize: true },
  { label: "Orders", href: "/admin/orders", icon: Package },
];
