export enum Role {
  // Platform operator (utility portal) — manages agencies/plans across the whole SaaS.
  PLATFORM_ADMIN = 'platform_admin',
  // Tenant roles — scoped to a single Agency.
  ADMIN = 'admin',
  // Warehouse-scoped, permission-gated "restricted admin" — see
  // common/managerPermissions.ts. Logs into the same /admin portal as ADMIN;
  // every mutating action re-checks the manager's own permission set
  // server-side, the route-level @Roles(...) guard alone is never enough.
  MANAGER = 'manager',
  DELIVERY_AGENT = 'delivery_agent',
  CONSUMER = 'consumer',
}
