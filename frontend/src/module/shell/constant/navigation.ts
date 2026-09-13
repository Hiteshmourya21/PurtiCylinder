import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Users, Truck, Warehouse, Package, Receipt, MapPinned, Settings, Zap, CreditCard } from "lucide-react";

export interface NavItem {
  label: string; // English literal — passed through t()
  href: string;
  icon: LucideIcon;
  // Plan feature key gating this item — hidden when the resolved agency
  // config has this feature off. Omit for anything ungated.
  requiresFeature?: string;
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Action Center", href: "/admin/actions", icon: Zap },
  { label: "Orders", href: "/admin/orders", icon: Package },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck },
  { label: "Warehouses", href: "/admin/warehouses", icon: Warehouse },
  { label: "Transactions", href: "/admin/transactions", icon: Receipt, requiresFeature: "udharManagement" },
  { label: "Live Tracking", href: "/admin/tracking", icon: MapPinned },
  { label: "Settings", href: "/admin/settings", icon: Settings },
  { label: "My Plan", href: "/admin/plan", icon: CreditCard },
];
