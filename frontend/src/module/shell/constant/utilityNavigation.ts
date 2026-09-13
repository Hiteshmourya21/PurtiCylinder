import { Building2, CreditCard, PackagePlus } from "lucide-react";
import type { NavItem } from "./navigation";

export const UTILITY_NAV_ITEMS: NavItem[] = [
  { label: "Agencies", href: "/utility/agencies", icon: Building2 },
  { label: "Plans", href: "/utility/plans", icon: CreditCard },
  { label: "Add-ons", href: "/utility/add-ons", icon: PackagePlus },
];
