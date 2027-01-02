import { MANAGER_PERMISSION_KEYS, type ManagerPermissionKey } from "@/types";

// Human-readable label + one-line description per permission — drives the
// checklist in CreateManagerDialog/EditTenantUserDialog. Order here is the
// display order (roughly the order an admin would think through a
// manager's day, not alphabetical).
export const MANAGER_PERMISSION_LABELS: Record<ManagerPermissionKey, { label: string; description: string }> = {
  assignOrder: { label: "Assign orders", description: "Assign a pending order to a delivery agent." },
  reassignOrder: { label: "Reassign orders", description: "Move an already-assigned order to a different agent." },
  cancelOrder: { label: "Cancel orders", description: "Cancel an order that hasn't been completed yet." },
  viewDeliveryOtp: { label: "View delivery OTP", description: "See the OTP needed to confirm a delivery." },
  completeDelivery: { label: "Complete delivery", description: "Verify and close out a delivered order, reconciling payment. Also approve empties from customers without a phone." },
  setPriority: { label: "Set priority", description: "Choose an order's priority (normal/high/urgent) at assignment." },
  setExpectedDelivery: { label: "Set expected delivery time", description: "Set an explicit delivery deadline for an order." },
  adjustTruckInventory: { label: "Adjust truck inventory", description: "Correct a delivery agent's (or customer's) cylinder counts." },
  editProfile: { label: "Edit profiles", description: "Edit a customer's or agent's name/phone/address/area." },
  updateCustomerLocation: { label: "Update customer location", description: "Set a customer's delivery location on their behalf." },
  adjustWarehouseInventory: { label: "Adjust warehouse inventory", description: "Factory-in/out, transfer, or manually correct warehouse stock." },
  createOrder: { label: "Create orders", description: "Place an order on behalf of a customer." },
  confirmPickup: { label: "Confirm pickup", description: "Verify how many cylinders an agent actually loaded for delivery." },
  confirmDeliverySlot: { label: "Confirm delivery slots", description: "Confirm or adjust a customer's proposed delivery window." },
  approveExtraLoad: { label: "Approve extra cylinders", description: "Let an agent load more cylinders than the order, or refuse." },
};

export { MANAGER_PERMISSION_KEYS };
