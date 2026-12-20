import { LayoutDashboard, ShoppingCart, Package, Wallet, User } from "lucide-react";
import type { NavItem } from "./navigation";

export const USER_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", shortLabel: "Home", href: "/user/dashboard", icon: LayoutDashboard },
  { label: "Order Cylinders", shortLabel: "Book", href: "/user/order", icon: ShoppingCart },
  { label: "My Orders", shortLabel: "Orders", href: "/user/orders", icon: Package },
  { label: "Udhar & Payments", shortLabel: "Udhar", href: "/user/udhar", icon: Wallet, requiresFeature: "udharManagement" },
  { label: "Account", href: "/user/account", icon: User },
];
