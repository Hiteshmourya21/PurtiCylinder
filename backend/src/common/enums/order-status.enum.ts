export enum OrderStatus {
  PENDING = 'pending',
  ASSIGNED = 'assigned',
  PICKED_UP = 'pickedup',
  IN_TRANSIT = 'in-transit',
  PARTIAL_DELIVERY = 'partial-delivery',
  // Fully delivered (all cylinders handed over) but not yet closed — waits
  // for the two-step verification (customer confirms receipt, then admin
  // verifies/reconciles payment) before becoming COMPLETED. See
  // OrdersService.verifyCustomer/verifyAdmin.
  DELIVERED = 'delivered',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum PaymentStatus {
  UNPAID = 'unpaid',
  PARTIAL_PAID = 'partial-paid',
  PAID = 'paid',
}

export enum PaymentMethod {
  CASH = 'cash',
  UPI = 'upi',
  CARD = 'card',
  CREDIT = 'credit', // udhar
  // Money the customer paid earlier, taken from their khata. Not new money.
  ADVANCE = 'advance',
}

/** Ways to pay udhar back. */
export const REPAYMENT_METHODS = [PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.CARD] as const;
export type RepaymentMethod = (typeof REPAYMENT_METHODS)[number];
