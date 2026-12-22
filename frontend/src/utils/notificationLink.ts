// Shared by the in-app notification bell (NotificationsBellView) and the
// native-push tap handler (useNotificationTapNavigation) so both resolve a
// notification to the exact same in-portal route — see nativeBridge.ts's
// NOTIFICATION_TAPPED message, whose `data` shape intentionally mirrors
// AppNotification's relatedOrder/relatedCustomer fields.
export interface NotificationLinkData {
  type?: string;
  relatedOrder?: string | null;
  relatedCustomer?: string | null;
}

/**
 * `basePath` is one of "/admin" | "/user" | "/delivery" — only /admin has a
 * customer-detail route, so a customer-only notification (e.g. a pickup
 * request) resolves to the portal's dashboard on /user and to nothing
 * (non-navigable) on /delivery, rather than 404ing on a route that doesn't
 * exist there.
 */
export function resolveNotificationLink(basePath: string, notification: NotificationLinkData): string | null {
  if (notification.type === "handover_submitted" && basePath === "/admin") return "/admin/day-close";
  if (notification.type === "manager_approval_requested" && basePath === "/admin") return "/admin/dashboard";
  if (notification.type === "handover_settled" && basePath === "/delivery") return "/delivery/handover";
  // `relatedCustomer` holds any person, not only a customer.
  if (notification.type === "agent_deletion_requested") {
    return basePath === "/admin" ? `/admin/delivery-agents/${notification.relatedCustomer}` : null;
  }
  if (notification.relatedOrder) return `${basePath}/orders/${notification.relatedOrder}`;
  if (notification.relatedCustomer) {
    if (basePath === "/admin") return `${basePath}/customers/${notification.relatedCustomer}`;
    if (basePath === "/user") return `${basePath}/dashboard`;
    return null;
  }
  return null;
}
