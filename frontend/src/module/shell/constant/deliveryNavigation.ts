import { Package, MapPinned, Truck, User, Wallet } from "lucide-react";
import type { NavItem } from "./navigation";

export const DELIVERY_NAV_ITEMS: NavItem[] = [
  { label: "My Deliveries", shortLabel: "Deliveries", href: "/delivery/orders", icon: Package },
  { label: "My Truck", shortLabel: "Truck", href: "/delivery/truck", icon: Truck },
  { label: "End of day", href: "/delivery/handover", icon: Wallet },
  { label: "Nearby Orders", shortLabel: "Nearby", href: "/delivery/nearby", icon: MapPinned },
  { label: "Account", href: "/delivery/account", icon: User },
];

// Four tabs fit beside "Menu". End of day is opened from the cash line on My
// Deliveries and My Truck.
export const DELIVERY_BOTTOM_NAV_ITEMS = DELIVERY_NAV_ITEMS.filter((item) => item.href !== "/delivery/handover");
