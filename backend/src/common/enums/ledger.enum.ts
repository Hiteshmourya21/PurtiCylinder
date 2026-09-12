// Udhar (debt) ledger entry types.
export enum LedgerEntryType {
  UDHAR_GIVEN = 'udhar_given', // cylinder handed out without payment
  PAYMENT_RECEIVED = 'payment_received', // customer repaid part/all of their balance
  ORDER_CREDIT_CHARGE = 'order_credit_charge', // an order was paid via credit/udhar
  ADJUSTMENT = 'adjustment', // manual correction by admin
}

// Physical cylinder movement ledger.
export enum CylinderMovementType {
  DROP = 'drop', // agent -> consumer (filled cylinders delivered)
  PICKUP = 'pickup', // consumer -> agent (empty cylinders collected)
}

export enum FactoryMovementType {
  FILLED_IN = 'filled_in', // warehouse receives filled cylinders from the factory
  EMPTY_OUT = 'empty_out', // warehouse sends empties to the factory
}
