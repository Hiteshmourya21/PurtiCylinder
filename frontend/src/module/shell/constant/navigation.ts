import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Users, Truck, Warehouse, Package, Receipt, MapPinned, Settings, Zap, CreditCard } from "lucide-react";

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
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Action Center", href: "/admin/actions", icon: Zap },
  { label: "Orders", href: "/admin/orders", icon: Package },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck },
  { label: "Warehouses", href: "/admin/warehouses", icon: Warehouse },
  { label: "Transactions", href: "/admin/transactions", icon: Receipt, requiresFeature: "udharManagement" },
  {
    label: "Live Tracking",
    href: "/admin/tracking",
    icon: MapPinned,
    requiresFeature: "liveTracking",
    featureDefault: false,
  },
  { label: "Settings", href: "/admin/settings", icon: Settings },
  { label: "My Plan", href: "/admin/plan", icon: CreditCard },
];
