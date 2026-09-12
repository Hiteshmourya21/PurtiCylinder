import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Users, Truck, Warehouse, Package } from "lucide-react";

export interface NavItem {
  label: string; // English literal — passed through t()
  href: string;
  icon: LucideIcon;
}

// Grows as each admin-portal feature is ported over in Phase 4 (Customers,
// Orders, Delivery Agents, Warehouses, Inventory).
export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Customers", href: "/admin/dashboard", icon: Users },
  { label: "Delivery Agents", href: "/admin/dashboard", icon: Truck },
  { label: "Warehouses", href: "/admin/dashboard", icon: Warehouse },
  { label: "Orders", href: "/admin/dashboard", icon: Package },
];
