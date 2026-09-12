export enum Role {
  // Platform operator (utility portal) — manages agencies/plans across the whole SaaS.
  PLATFORM_ADMIN = 'platform_admin',
  // Tenant roles — scoped to a single Agency.
  ADMIN = 'admin',
  DELIVERY_AGENT = 'delivery_agent',
  CONSUMER = 'consumer',
}
