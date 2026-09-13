import type { OrderStatus, PaymentStatus } from "@/types";

// English literal labels (passed through t()) + a badge variant/className per
// status, shared by the Orders list and the Customers/Delivery-Agent detail
// pages so status colors stay consistent everywhere.
export const ORDER_STATUS_STYLES: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-muted text-muted-foreground" },
  assigned: { label: "Assigned", className: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  pickedup: {
    label: "Picked Up",
    className: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  },
  "in-transit": {
    label: "In Transit",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  },
  "partial-delivery": {
    label: "Partially Delivered",
    className: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  },
  delivered: {
    label: "Delivered",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  },
  completed: {
    label: "Completed",
    className: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
  },
  cancelled: { label: "Cancelled", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
};

export const PAYMENT_STATUS_STYLES: Record<PaymentStatus, { label: string; className: string }> = {
  unpaid: { label: "Unpaid", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
  "partial-paid": {
    label: "Partially Paid",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  },
  paid: { label: "Paid", className: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" },
};
