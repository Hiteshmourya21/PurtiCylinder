// Udhar (debt) ledger entry types.
export enum LedgerEntryType {
  UDHAR_GIVEN = 'udhar_given', // cylinder handed out without payment
  PAYMENT_RECEIVED = 'payment_received', // customer repaid part/all of their balance
  ORDER_CREDIT_CHARGE = 'order_credit_charge', // an order was paid via credit/udhar
  ADVANCE_USED = 'advance_used', // money the customer had paid ahead went to an order
  ADJUSTMENT = 'adjustment', // manual correction by admin
}

// Physical cylinder movement ledger.
export enum CylinderMovementType {
  DROP = 'drop', // agent -> consumer (filled cylinders delivered)
  PICKUP = 'pickup', // consumer -> agent (empty cylinders collected)
}

// Every warehouse stock change is recorded as one of these — the full
// inventory audit trail (backend.md §9/requirements: "not just current
// stock, but why it changed").
export enum FactoryMovementType {
  FILLED_IN = 'filled_in', // warehouse receives filled cylinders from the factory
  EMPTY_OUT = 'empty_out', // warehouse sends empties to the factory
  TRANSFER_IN = 'transfer_in', // received from another warehouse
  TRANSFER_OUT = 'transfer_out', // sent to another warehouse
  ORDER_DISPATCH = 'order_dispatch', // filled stock leaves for a delivery agent's truck
  AGENT_SPARE_LOAD = 'agent_spare_load', // an agent takes spare filled cylinders without an order
  ORDER_RETURN = 'order_return', // stock returned to warehouse (order cancelled after pickup)
  MANUAL_ADJUSTMENT = 'manual_adjustment', // admin correction (breakage, recount, etc.)
  AGENT_EMPTY_RETURN = 'agent_empty_return', // a delivery agent drops off empties from their truck
  AGENT_FILLED_RETURN = 'agent_filled_return', // a delivery agent brings back spare filled cylinders
  AGENT_FAULTY_RETURN = 'agent_faulty_return', // a delivery agent drops off faulty cylinders
  FAULTY_OUT = 'faulty_out', // warehouse sends faulty cylinders back to the factory
  PURCHASED = 'purchased', // new cylinders bought from the factory: the agency owns more
  GIVEN_BACK = 'given_back', // empties returned to the factory for good: the agency owns fewer
}
