import { Building2, CreditCard, Database, LayoutDashboard, PackagePlus, PhoneCall } from "lucide-react";
import type { NavItem } from "./navigation";

export const UTILITY_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/utility/dashboard", icon: LayoutDashboard },
  { label: "Demo requests", shortLabel: "Demos", href: "/utility/demo-requests", icon: PhoneCall },
  { label: "Agencies", href: "/utility/agencies", icon: Building2 },
  { label: "Plans", href: "/utility/plans", icon: CreditCard },
  { label: "Add-ons", href: "/utility/add-ons", icon: PackagePlus },
  { label: "System", href: "/utility/system", icon: Database },
];

// A phone has room for four tabs beside Menu.
export const UTILITY_BOTTOM_NAV_ITEMS = UTILITY_NAV_ITEMS.slice(0, 4);
