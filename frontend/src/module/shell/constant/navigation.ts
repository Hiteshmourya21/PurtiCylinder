import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Users, Truck, Warehouse, Package, Receipt, Settings } from "lucide-react";

export interface NavItem {
  label: string; // English literal — passed through t()
  href: string;
  icon: LucideIcon;
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Orders", href: "/admin/orders", icon: Package },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Delivery Agents", href: "/admin/delivery-agents", icon: Truck },
  { label: "Warehouses", href: "/admin/warehouses", icon: Warehouse },
  { label: "Transactions", href: "/admin/transactions", icon: Receipt },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];
