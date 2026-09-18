// Shared entity->URL map for an insight's relatedEntityType/relatedEntityId
// — used by both the Action Center's Insights card and every report
// preview's InsightsList, so a link added in one place is never missed in
// the other.
const INSIGHT_ENTITY_LINKS: Record<string, (id: string) => string> = {
  customer: (id) => `/admin/customers/${id}`,
  delivery_agent: (id) => `/admin/delivery-agents/${id}`,
  order: (id) => `/admin/orders/${id}`,
};

export function insightDrillDownUrl(relatedEntityType?: string | null, relatedEntityId?: string | null): string | null {
  if (!relatedEntityType || !relatedEntityId) return null;
  return INSIGHT_ENTITY_LINKS[relatedEntityType]?.(relatedEntityId) ?? null;
}
