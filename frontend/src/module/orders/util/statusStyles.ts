import type { OrderStatus, PaymentStatus } from "@/types";

// Neutral: nobody has started. Blue: moving. Yellow: someone has to act.
// Green: finished. Red: stopped or unpaid.
const CHIP = {
  neutral: "border-border bg-secondary text-secondary-foreground",
  moving: "bg-link-bg text-link",
  action: "bg-warn-bg text-warn",
  done: "bg-good-bg text-good",
  stopped: "bg-bad-bg text-bad",
};

// English literal labels (passed through t()) and a chip colour per status,
// shared by every page that shows one.
export const ORDER_STATUS_STYLES: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: CHIP.action },
  assigned: { label: "Assigned", className: CHIP.neutral },
  pickedup: { label: "Picked Up", className: CHIP.moving },
  "in-transit": { label: "In Transit", className: CHIP.moving },
  "partial-delivery": { label: "Partially Delivered", className: CHIP.action },
  delivered: { label: "Delivered", className: CHIP.action },
  completed: { label: "Completed", className: CHIP.done },
  cancelled: { label: "Cancelled", className: CHIP.stopped },
};

export const PAYMENT_STATUS_STYLES: Record<PaymentStatus, { label: string; className: string }> = {
  unpaid: { label: "Unpaid", className: CHIP.stopped },
  "partial-paid": { label: "Partially Paid", className: CHIP.action },
  paid: { label: "Paid", className: CHIP.done },
};
