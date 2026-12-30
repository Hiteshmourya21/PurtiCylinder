// Single source of truth for the human-readable ID scheme (replaces MongoDB
// ObjectId as the identity/foreign-key mechanism everywhere — see
// backend.md's "Human-Readable String IDs" section for the full writeup).
//
// Shape: agency-scoped entities are `{agencyId}-{entityCode}-{seq}`
// (e.g. "purti-o-000042"); platform-level entities (no owning agency) are
// `{entityCode}-{seq}` (e.g. "p-000001" for a Plan). An Agency's own _id has
// no entity code — it IS the prefix every child entity is built from.
export const ENTITY_CODES = {
  USER: 'u',
  ORDER: 'o',
  WAREHOUSE: 'w',
  LEDGER_ENTRY: 'l',
  NOTIFICATION: 'n',
  CYLINDER_TRANSACTION: 'ct',
  ORDER_EVENT: 'oe',
  PICKUP_REQUEST: 'pr',
  CYLINDER_PROBLEM: 'cp',
  PLAN: 'p',
  ADD_ON: 'ao',
  // Not in the originally-agreed code list — added because FactoryMovement
  // is a distinct collection from Warehouse and needs its own namespace, or
  // "purti-w-000001" would ambiguously refer to either a warehouse or a
  // movement record.
  FACTORY_MOVEMENT: 'fm',
  // Managing Pro.
  ATTENDANCE_RECORD: 'ar',
  PERFORMANCE_TARGET: 'pt',
  SHIFT: 'sh',
  AGENT_ACTIVITY_EVENT: 'ae',
  INVENTORY_ADJUSTMENT: 'iva',
  // Intelligence Pro.
  INSIGHT_ACTION: 'ia',
  // Managing Pro — manager 2-step-verification approval workflow + audit trail.
  MANAGER_ACTION: 'mpa',
  AUDIT_LOG_ENTRY: 'ale',
  AGENT_HANDOVER: 'ah',
  // Platform-level: a "request a demo" form submission.
  DEMO_REQUEST: 'dr',
  ACCOUNT_DELETION_REQUEST: 'adr',
  TAX_INVOICE: 'inv',
  EXPENSE: 'ex',
} as const;

export type EntityCode = (typeof ENTITY_CODES)[keyof typeof ENTITY_CODES];

// Sequence numbers are zero-padded so lexicographic (string) comparison never
// diverges from numeric order past single digits — cheap insurance against a
// future `.sort()`/manual-comparison bug, since these IDs are no longer
// chronologically sortable the way ObjectId was (never sort by _id; sort by
// createdAt instead).
export const ID_SEQUENCE_PAD_LENGTH = 6;

export function padSequence(seq: number): string {
  return String(seq).padStart(ID_SEQUENCE_PAD_LENGTH, '0');
}

// Custom agency ID / auto-generated agency ID prefix format: lowercase,
// starts with a letter, letters/digits/hyphens only, 2-20 chars.
export const AGENCY_ID_PATTERN = /^[a-z][a-z0-9-]{1,19}$/;

// Matches any ID this scheme could have generated: an agency ID, optionally
// followed by "-{entityCode}-{digits}" for agency-scoped entities, or a bare
// "{entityCode}-{digits}" for platform-level entities. Intentionally
// permissive about the prefix/code split (entity codes are known internally,
// but a DTO-level check just needs to reject obviously-wrong input, e.g. an
// empty string or a raw ObjectId-shaped hex string left over from old data).
export const GENERATED_ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*-\d{2,}$/;

export function isValidGeneratedId(value: unknown): value is string {
  return typeof value === 'string' && GENERATED_ID_PATTERN.test(value);
}
