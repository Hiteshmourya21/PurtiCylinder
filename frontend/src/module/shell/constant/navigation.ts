import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Users, Truck, Warehouse, Package, Receipt, MapPinned, Settings, Zap } from "lucide-react";

export interface NavItem {
  label: string; // English literal — passed through t()
  href: string;
  icon: LucideIcon;
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Action Center", href: "/admin/actions", icon: Zap },
  { label: "Orders", href: "/admin/orders", icon: Package },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck },
  { label: "Warehouses", href: "/admin/warehouses", icon: Warehouse },
  { label: "Transactions", href: "/admin/transactions", icon: Receipt },
  { label: "Live Tracking", href: "/admin/tracking", icon: MapPinned },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];
