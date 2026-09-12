// Single source of truth for every backend endpoint path. Never inline a URL
// in a hook or component — add it here so a backend contract change is a
// one-line edit instead of a grep-and-replace across the app.
export const API_URLS = {
  auth: {
    registerAgency: () => "/auth/register-agency",
    login: () => "/auth/login",
    refresh: () => "/auth/refresh",
    me: () => "/auth/me",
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
  },
  warehouses: {
    list: () => "/warehouses",
    create: () => "/warehouses",
    movements: (id: string) => `/warehouses/${id}/movements`,
    factoryIn: (id: string) => `/warehouses/${id}/factory-in`,
    factoryOut: (id: string) => `/warehouses/${id}/factory-out`,
    transfer: (id: string) => `/warehouses/${id}/transfer`,
  },
  orders: {
    list: () => "/orders",
    detail: (id: string) => `/orders/${id}`,
    place: () => "/orders",
    assign: (id: string) => `/orders/${id}/assign`,
    pickup: (id: string) => `/orders/${id}/pickup`,
    inTransit: (id: string) => `/orders/${id}/in-transit`,
    deliver: (id: string) => `/orders/${id}/deliver`,
    cancel: (id: string) => `/orders/${id}/cancel`,
  },
  ledger: {
    outstanding: () => "/ledger/outstanding",
    statement: (customerId: string) => `/ledger/customers/${customerId}`,
    giveUdhar: (customerId: string) => `/ledger/customers/${customerId}/udhar`,
    recordRepayment: (customerId: string) => `/ledger/customers/${customerId}/repayment`,
  },
  analytics: {
    dashboard: () => "/analytics/dashboard",
  },
};
