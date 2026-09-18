// Single source of truth for every backend endpoint path. Never inline a URL
// in a hook or component — add it here so a backend contract change is a
// one-line edit instead of a grep-and-replace across the app.
export const API_URLS = {
  auth: {
    registerAgency: () => "/auth/register-agency",
    login: () => "/auth/login",
    refresh: () => "/auth/refresh",
    me: () => "/auth/me",
    logout: () => "/auth/logout",
  },
  agency: {
    configuration: () => "/agency/configuration",
    updateConfig: () => "/agency/config",
  },
  theme: {
    get: () => "/theme",
    update: () => "/agency/theme",
  },
  users: {
    list: () => "/users",
    create: () => "/users",
    detail: (id: string) => `/users/${id}`,
    me: () => "/users/me",
    changePassword: () => "/users/me/password",
    deviceToken: () => "/users/me/device-token",
    destination: () => "/users/me/destination",
    export: () => "/users/export",
  },
  warehouses: {
    list: () => "/warehouses",
    create: () => "/warehouses",
    lowStock: () => "/warehouses/low-stock",
    allMovements: () => "/warehouses/movements",
    movementsExport: () => "/warehouses/movements/export",
    movements: (id: string) => `/warehouses/${id}/movements`,
    factoryIn: (id: string) => `/warehouses/${id}/factory-in`,
    factoryOut: (id: string) => `/warehouses/${id}/factory-out`,
    transfer: (id: string) => `/warehouses/${id}/transfer`,
    adjust: (id: string) => `/warehouses/${id}/adjust`,
  },
  orders: {
    list: () => "/orders",
    export: () => "/orders/export",
    detail: (id: string) => `/orders/${id}`,
    activity: (id: string) => `/orders/${id}/activity`,
    tracking: (id: string) => `/orders/${id}/tracking`,
    assignmentSuggestions: (id: string) => `/orders/${id}/assignment-suggestions`,
    place: () => "/orders",
    assign: (id: string) => `/orders/${id}/assign`,
    pickup: (id: string) => `/orders/${id}/pickup`,
    inTransit: (id: string) => `/orders/${id}/in-transit`,
    deliver: (id: string) => `/orders/${id}/deliver`,
    cancel: (id: string) => `/orders/${id}/cancel`,
    verifyCustomer: (id: string) => `/orders/${id}/verify-customer`,
    verifyAdmin: (id: string) => `/orders/${id}/verify-admin`,
    agentActivity: (agentId: string) => `/orders/agent/${agentId}/activity`,
    agentCashInHand: (agentId: string) => `/orders/agent/${agentId}/cash-in-hand`,
    agentCylinderStats: (agentId: string) => `/orders/agent/${agentId}/cylinder-stats`,
    payments: () => "/orders/payments",
    paymentsExport: () => "/orders/payments/export",
  },
  ledger: {
    outstanding: () => "/ledger/outstanding",
    transactions: () => "/ledger/transactions",
    transactionsExport: () => "/ledger/transactions/export",
    statement: (customerId: string) => `/ledger/customers/${customerId}`,
    giveUdhar: (customerId: string) => `/ledger/customers/${customerId}/udhar`,
    recordRepayment: (customerId: string) => `/ledger/customers/${customerId}/repayment`,
  },
  analytics: {
    dashboard: () => "/analytics/dashboard",
    comparison: () => "/analytics/comparison",
    usage: () => "/analytics/usage",
  },
  notifications: {
    list: () => "/notifications",
    unreadCount: () => "/notifications/unread-count",
    markRead: (id: string) => `/notifications/${id}/read`,
    markAllRead: () => "/notifications/read-all",
  },
  delivery: {
    location: () => "/delivery/location",
    availability: () => "/delivery/availability",
    nearbyOrders: () => "/delivery/nearby-orders",
    activeByProximity: () => "/delivery/active-by-proximity",
    activeAgents: () => "/delivery/active-agents",
    returnEmpties: () => "/delivery/return-empties",
    opsSummary: () => "/delivery/ops-summary",
  },
  pickupRequests: {
    list: () => "/pickup-requests",
    create: () => "/pickup-requests",
    respond: (id: string) => `/pickup-requests/${id}/respond`,
  },
  attendance: {
    clockIn: () => "/attendance/clock-in",
    clockOut: () => "/attendance/clock-out",
    status: () => "/attendance/status",
    me: () => "/attendance/me",
    list: () => "/attendance",
    markLeave: () => "/attendance/leave",
    shifts: () => "/attendance/shifts",
    deleteShift: (id: string) => `/attendance/shifts/${id}`,
    assignShift: (userId: string) => `/attendance/agents/${userId}/shift`,
  },
  performanceTargets: {
    list: () => "/performance-targets",
    create: () => "/performance-targets",
    delete: (id: string) => `/performance-targets/${id}`,
  },
  intelligence: {
    dashboard: () => "/intelligence/dashboard",
    businessReport: () => "/intelligence/reports/business",
    customerReport: () => "/intelligence/reports/customer",
    agentReport: () => "/intelligence/reports/agent",
    businessReportExport: () => "/intelligence/reports/business/export",
    customerReportExport: () => "/intelligence/reports/customer/export",
    agentReportExport: () => "/intelligence/reports/agent/export",
    actions: () => "/intelligence/actions",
    updateAction: (id: string) => `/intelligence/actions/${id}`,
  },
  platformAgencies: {
    list: () => "/platform/agencies",
    create: () => "/platform/agencies",
    detail: (id: string) => `/platform/agencies/${id}`,
    assignPlan: (id: string) => `/platform/agencies/${id}/plan`,
    suspend: (id: string) => `/platform/agencies/${id}/suspend`,
    reactivate: (id: string) => `/platform/agencies/${id}/reactivate`,
    delete: (id: string) => `/platform/agencies/${id}`,
    assignAddOn: (id: string) => `/platform/agencies/${id}/addons`,
    removeAddOn: (id: string, addOnId: string) => `/platform/agencies/${id}/addons/${addOnId}`,
  },
  plans: {
    list: () => "/platform/plans",
    create: () => "/platform/plans",
    detail: (id: string) => `/platform/plans/${id}`,
    delete: (id: string) => `/platform/plans/${id}`,
  },
  addOns: {
    list: () => "/platform/add-ons",
    create: () => "/platform/add-ons",
    detail: (id: string) => `/platform/add-ons/${id}`,
    delete: (id: string) => `/platform/add-ons/${id}`,
  },
};

export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
