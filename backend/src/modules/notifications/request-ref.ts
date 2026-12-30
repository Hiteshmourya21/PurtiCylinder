/** Requests somebody has to answer. Every other notification is only information. */
export type ApprovalKind =
  | 'completion'
  | 'extra_load'
  | 'manager_action'
  | 'cylinder_problem'
  | 'delivery_slot'
  | 'handover'
  | 'pickup';

/**
 * Ties a notification to the request it is about. Whether that request still
 * waits is read from the request itself, never from the notification.
 */
export const requestRef = (kind: ApprovalKind, id: string) => `${kind}:${id}`;
