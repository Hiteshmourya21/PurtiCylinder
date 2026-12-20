import { Package, MapPinned, User } from "lucide-react";
import type { NavItem } from "./navigation";

export const DELIVERY_NAV_ITEMS: NavItem[] = [
  { label: "My Deliveries", shortLabel: "Deliveries", href: "/delivery/orders", icon: Package },
  { label: "Nearby Orders", shortLabel: "Nearby", href: "/delivery/nearby", icon: MapPinned },
  { label: "Account", href: "/delivery/account", icon: User },
];
