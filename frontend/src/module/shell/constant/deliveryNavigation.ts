import { Package, MapPinned, Truck, User } from "lucide-react";
import type { NavItem } from "./navigation";

export const DELIVERY_NAV_ITEMS: NavItem[] = [
  { label: "My Deliveries", shortLabel: "Deliveries", href: "/delivery/orders", icon: Package },
  { label: "My Truck", shortLabel: "Truck", href: "/delivery/truck", icon: Truck },
  { label: "Nearby Orders", shortLabel: "Nearby", href: "/delivery/nearby", icon: MapPinned },
  { label: "Account", href: "/delivery/account", icon: User },
];
