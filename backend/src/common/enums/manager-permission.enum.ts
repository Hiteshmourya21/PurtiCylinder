// The fixed, configurable set of things a warehouse-scoped Manager can be
// granted. Deliberately a closed list (not a free string like InsightAction's
// `type`) — every permission here gates a real, specific service call, so a
// typo'd key would silently do nothing rather than fail loudly. Adding a new
// one is a deliberate code change, not admin-configurable.
//
// Deliberately NOT on this list, always denied to a manager regardless of
// plan/config: analytics/Intelligence Pro/reports, plans/add-ons, agency
// settings, creating/editing other managers or admins, another user's
// password/email/credentials, udhar-limit edits (credit-risk decision) —
// none of these fit "runs day-to-day warehouse ops."
export enum ManagerPermissionKey {
  ASSIGN_ORDER = 'assignOrder',
  REASSIGN_ORDER = 'reassignOrder',
  CANCEL_ORDER = 'cancelOrder',
  VIEW_DELIVERY_OTP = 'viewDeliveryOtp',
  COMPLETE_DELIVERY = 'completeDelivery',
  SET_PRIORITY = 'setPriority',
  SET_EXPECTED_DELIVERY = 'setExpectedDelivery',
  ADJUST_TRUCK_INVENTORY = 'adjustTruckInventory',
  EDIT_PROFILE = 'editProfile',
  UPDATE_CUSTOMER_LOCATION = 'updateCustomerLocation',
  ADJUST_WAREHOUSE_INVENTORY = 'adjustWarehouseInventory',
  CREATE_ORDER = 'createOrder',
  CONFIRM_PICKUP = 'confirmPickup',
  // Delivery Pro's delivery slots — confirm or adjust a customer's proposed
  // delivery window. See OrdersService.confirmSlot.
  CONFIRM_DELIVERY_SLOT = 'confirmDeliverySlot',
  // Approve or reject an agent's request to load more than the order.
  APPROVE_EXTRA_LOAD = 'approveExtraLoad',
}

export const MANAGER_PERMISSION_KEYS: ManagerPermissionKey[] = Object.values(ManagerPermissionKey);
