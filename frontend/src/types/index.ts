export type Role = "platform_admin" | "admin" | "manager" | "delivery_agent" | "consumer";

export type Locale = "en" | "hi";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface AgentLocation extends GeoPoint {
  updatedAt: string;
}

// Many list/detail endpoints populate a ref field with a name/phone snippet;
// create responses return the bare id string. Components should read via
// the `refName`/`refId` helpers in utils/format.ts rather than assuming one shape.
export type PopulatedRef<T> = string | (T & { _id: string });

export interface LegalConsent {
  version: string;
  locale: Locale;
  acceptedAt: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  agency: string | null;
  phone?: string;
  address?: string;
  // Free-text area/zone (consumer only) — Delivery Pro's area-wise performance breakdown.
  area?: string | null;
  cylinderPrices?: Record<string, number>;
  udharLimit?: number | null;
  udharBalanceCache?: number;
  filledInventory?: Record<string, number>;
  emptyInventory?: Record<string, number>;
  faultyInventory?: Record<string, number>;
  locale: Locale;
  isActive: boolean;
  createdAt?: string;
  location?: GeoPoint | null;
  currentLocation?: AgentLocation | null;
  isAvailable?: boolean;
  // Managing Pro — only meaningful for a delivery_agent.
  shift?: string | null;
  // Consumer-only — when true, the customer can't self-update their own
  // location (admin-locked, see featureGating.md-adjacent notes).
  locationLocked?: boolean;
  // Consumer-only, for tax invoices.
  gstin?: string | null;
  gstStateCode?: string | null;
  // Manager role only — which Warehouse this manager is scoped to.
  warehouse?: string | null;
  // Manager role only — see ManagerPermissionKey/ManagerPermissions below.
  managerPermissions?: ManagerPermissions;
  // Agent and customer only: rules that differ from Settings. Missing or null: as in Settings.
  permissionOverrides?: PermissionOverrides;
  // The terms and privacy version this person agreed to, set only by them.
  legalConsent?: LegalConsent | null;
  // Set when the person's data was erased. Nothing about them can change any more.
  deletedAt?: string | null;
}

export interface DeletionBlocker {
  type: "open_orders" | "udhar" | "cylinders" | "cash";
  // Negative udhar: the agency owes the customer.
  amount: number;
}

export interface DeletionState {
  deleted: boolean;
  requestedAt: string | null;
  // The agency's owner: the platform finishes it, and it closes the agency.
  closesAgency: boolean;
  blockers: DeletionBlocker[];
}

export interface PlatformDeletionRequest {
  _id: string;
  requestedAt: string;
  role: Role;
  user: { _id: string; name: string };
  agency: { _id: string; name: string };
  closesAgency: boolean;
}

export type ManagerPermissionKey =
  | "assignOrder"
  | "reassignOrder"
  | "cancelOrder"
  | "viewDeliveryOtp"
  | "completeDelivery"
  | "setPriority"
  | "setExpectedDelivery"
  | "adjustTruckInventory"
  | "editProfile"
  | "updateCustomerLocation"
  | "adjustWarehouseInventory"
  | "createOrder"
  | "confirmPickup"
  | "confirmDeliverySlot"
  | "approveExtraLoad";

export const MANAGER_PERMISSION_KEYS: ManagerPermissionKey[] = [
  "assignOrder",
  "reassignOrder",
  "cancelOrder",
  "viewDeliveryOtp",
  "completeDelivery",
  "setPriority",
  "setExpectedDelivery",
  "adjustTruckInventory",
  "editProfile",
  "updateCustomerLocation",
  "adjustWarehouseInventory",
  "createOrder",
  "confirmPickup",
  "confirmDeliverySlot",
  "approveExtraLoad",
];

export interface ManagerPermissionSetting {
  enabled: boolean;
  // When true, this manager's use of this permission is deferred to a
  // PendingManagerAction instead of running immediately — see
  // PendingManagerAction/AuditLogEntry below.
  requiresApproval: boolean;
}

export type ManagerPermissions = Partial<Record<ManagerPermissionKey, ManagerPermissionSetting>>;

// Managing Pro — 2-step-verification workflow + audit trail (Increment 2).
export type PendingManagerActionStatus = "pending" | "approved" | "rejected";
export type ManagerActionTargetType = "order" | "warehouse" | "inventory-adjustment" | "user";

export interface PendingManagerAction {
  _id: string;
  agency: string;
  manager: string;
  managerName: string;
  permission: ManagerPermissionKey;
  targetType: ManagerActionTargetType;
  targetId: string | null;
  summary: string;
  payload: Record<string, unknown>;
  status: PendingManagerActionStatus;
  decidedBy: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

// What a manager-gated mutation (place/assign/cancel/verify order, etc.)
// returns instead of its normal result when that manager's permission has
// 2-step verification on — the action was queued, not performed. Never
// returned for an admin caller.
export interface PendingManagerActionResult {
  pending: true;
  pendingActionId: string;
}

export type AuditLogEntryStatus = "completed" | "pending_approval" | "approved" | "rejected";

export interface AuditLogEntry {
  _id: string;
  agency: string;
  manager: string;
  managerName: string;
  permission: ManagerPermissionKey;
  targetType: ManagerActionTargetType;
  targetId: string | null;
  summary: string;
  status: AuditLogEntryStatus;
  decidedBy: string | null;
  decidedByName: string | null;
  relatedPendingActionId: string | null;
  createdAt: string;
}

// The shape every backend error response takes (see backend's AllExceptionsFilter).
export interface ApiErrorBody {
  success: false;
  code: string;
  message: string;
  errors?: unknown[];
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export type MoneyHistoryType =
  | "payment"
  | "udhar_given"
  | "repayment"
  | "adjustment"
  | "cash_count"
  | "order_closed"
  | "order_closed_short"
  | "order_cancelled";

export interface MoneyHistoryRow {
  _id: string;
  at: string;
  type: MoneyHistoryType;
  actor: { _id: string; name: string } | null;
  customer: { _id: string; name: string } | null;
  agent: { _id: string; name: string } | null;
  order: string | null;
  amount: number | null;
  expected: number | null;
  method: PaymentMethod | null;
  note: string | null;
}

export type ExpenseCategory = "cylinders" | "fuel" | "salary" | "rent" | "vehicle" | "other";

export interface Expense {
  _id: string;
  date: string; // yyyy-mm-dd
  category: ExpenseCategory;
  amount: number;
  note: string | null;
  // Set when it comes from a stock movement: changed on the Stock page, not here.
  movement?: CylinderHistoryRow["type"];
}

export interface ExpenseMonth {
  month: string; // yyyy-mm
  moneyIn: { orders: number; udhar: number; refunds: number; total: number };
  moneyOut: { byCategory: { category: ExpenseCategory; amount: number; count: number }[]; total: number };
  left: number;
  expenses: Expense[];
}

export interface GstConfig {
  gstin: string;
  legalName: string;
  address: string;
  invoicePrefix: string;
  rates: { cylinderType: string; hsn: string; ratePercent: number }[];
}

export interface TaxTotals {
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface TaxInvoice {
  _id: string;
  number: string;
  issuedAt: string;
  seller: { legalName: string; gstin: string; address: string; stateCode: string };
  buyerGstin: string | null;
  buyerStateCode: string;
  lines: (TaxTotals & {
    cylinderType: string;
    hsn: string;
    ratePercent: number;
    quantity: number;
    unitPrice: number;
  })[];
  totals: TaxTotals;
}

export interface TaxInvoiceState {
  invoice: TaxInvoice | null;
  // Why there is none. Null with no invoice: the owner can issue it now.
  blockedBy: "gst_off" | "not_completed" | "rate_missing" | "no_prices" | "nothing_charged" | null;
}

export type ExtraLoadMode = "off" | "approval" | "allowed";

/** What the owner allows, for everyone in Settings or for one person on their profile. */
export interface Permissions {
  agentsCanTakeOrders: boolean;
  agentCompleteMode: ExtraLoadMode;
  pickupWithoutPhoneMode: ExtraLoadMode;
  extraLoadMode: ExtraLoadMode;
  agentsCanSellExtra: boolean;
  agentsCanLoadSpare: boolean;
  agentsCanCollectUdhar: boolean;
  customersCanCancel: boolean;
}

export type PermissionOverrides = { [K in keyof Permissions]?: Permissions[K] | null };

export interface AgencyConfiguration {
  agency: { id: string; name: string; subscriptionStatus: "active" | "suspended" };
  businessConfig: {
    cylinderTypes: string[];
    pricingMode: "per-type" | "flat";
    defaultCylinderPrices: Record<string, number>;
    defaultUdharLimit: number;
    currency: string;
    // Null: the agency issues no tax invoices.
    gst?: GstConfig | null;
    defaultLocale: Locale;
    lowStockThreshold: number;
    // May an agent load more than the order? Absent on older cached responses.
    extraLoadMode?: ExtraLoadMode;
    // May an agent complete an order after delivering all or part of it? Absent: no.
    agentCompleteMode?: ExtraLoadMode;
    // May an agent collect empties from a customer who can't approve in the app? Absent: with approval.
    pickupWithoutPhoneMode?: ExtraLoadMode;
    // May an agent take an unassigned order? Absent: no.
    agentsCanTakeOrders?: boolean;
    // May an agent give more than ordered, from spare stock on the truck? Absent: no.
    agentsCanSellExtra?: boolean;
    // May an agent take spare cylinders from a warehouse without an order? Absent: no.
    agentsCanLoadSpare?: boolean;
    // May an agent take udhar money from a customer? Absent: yes.
    agentsCanCollectUdhar?: boolean;
    // May a customer cancel until the order is loaded? Absent: yes.
    customersCanCancel?: boolean;
    // Days a customer has to report a faulty cylinder. Absent: 7.
    problemReportDays?: number;
    // The number customers call. Null or absent until the owner adds one.
    customerPhone?: string | null;
    // Where customers pay by UPI. Null or absent until the owner adds one.
    upiId?: string | null;
    upiPayeeName?: string | null;
    // The language of the owner's daily summary email. Null or absent: off.
    dailySummaryEmail?: Locale | null;
    // Delivery Pro SLA — minutes from assignment to promised delivery, per priority.
    defaultSlaMinutes: { enabled: boolean; normal: number; high: number; urgent: number };
  };
  plan: {
    name: string;
    slug: string;
    billingPeriod: PlanBillingPeriod;
    price: number;
    // Yearly charge after the first year. 0 when the plan has none.
    maintenancePrice?: number;
  } | null;
  maintenanceDueAt?: string | null;
  activeAddOns: {
    id: string;
    name: string;
    slug: string;
    features: string[];
    price: number;
    billingPeriod: BillingPeriod;
    isActive: boolean;
    assignedAt: string;
  }[];
  limits: Record<string, number>;
  features: Record<string, boolean>;
}

// GET /analytics/usage — current usage against each enforceable limit key,
// keyed identically to AgencyConfiguration.limits.
export type AgencyUsage = Record<string, number>;

export type BillingPeriod = "monthly" | "quarterly" | "annual";
// Only a plan can be bought once; add-ons always renew.
export type PlanBillingPeriod = BillingPeriod | "one-time";

// Billing metadata only — price/billingPeriod are stored data, no payment
// gateway wired up.
export interface Plan {
  _id: string;
  name: string;
  slug: string;
  limits: Record<string, number>;
  features: Record<string, boolean>;
  isDefault: boolean;
  isActive: boolean;
  isPublic?: boolean;
  billingPeriod: PlanBillingPeriod;
  price: number;
  maintenancePrice?: number;
  createdAt: string;
}

export interface AddOn {
  _id: string;
  name: string;
  slug: string;
  description: string;
  // Bundle — e.g. ["deliveryPro", "liveTracking"] so a customer buying
  // Delivery Pro gets Live Tracking included, not as a separate purchase.
  features: string[];
  price: number;
  billingPeriod: BillingPeriod;
  isActive: boolean;
  isPublic?: boolean;
  createdAt: string;
}

export interface AgencyActiveAddOn {
  addOn: PopulatedRef<AddOn>;
  assignedAt: string;
}

// One row of GET /platform/agencies.
export interface AgencyListItem {
  _id: string;
  name: string;
  owner: PopulatedRef<{ name: string; email: string }>;
  plan: PopulatedRef<{ name: string; slug: string }> | null;
  subscriptionStatus: "active" | "suspended";
  isArchived: boolean;
  createdAt: string;
}

// GET /platform/agencies/:id — the utility portal's agency detail page.
export interface AgencyPlatformDetail {
  agency: {
    id: string;
    name: string;
    subscriptionStatus: "active" | "suspended";
    isArchived: boolean;
    createdAt: string;
    maintenanceDueAt?: string | null;
  };
  owner: { _id: string; name: string; email: string };
  plan: { id: string; name: string; slug: string; maintenancePrice?: number } | null;
  businessConfig: AgencyConfiguration["businessConfig"];
  activeAddOns: AgencyActiveAddOn[];
  limits: Record<string, number>;
  features: Record<string, boolean>;
}

// GET /platform/maintenance-due: overdue, or due within 30 days.
export interface MaintenanceDue {
  id: string;
  name: string;
  dueAt: string;
  amount: number;
}

// GET /platform/system-stats: totals across every agency.
export interface DeliveryPhotos {
  /** For the agent, while at the door. */
  canAdd: boolean;
  /** The address works for an hour. */
  photos: { id: string; takenAt: string; url: string }[];
}

export interface PhotoStorage {
  isConfigured: boolean;
  /** Null when Cloudinary did not answer. */
  usage: { storageBytes: number; creditsUsed: number; creditsLimit: number } | null;
  photos: { count: number; bytes: number };
  /** Hidden already, but not deleted at Cloudinary yet. */
  waiting: number;
  older: { months: number; count: number; bytes: number }[];
}

export interface SystemStats {
  checkedAt: string;
  /** Null when the database user may not read sizes. */
  database: {
    dataBytes: number;
    indexBytes: number;
    usedBytes: number;
    limitBytes: number | null;
    diskBytes: number;
    records: number;
    collections: { name: string; records: number; bytes: number }[];
  } | null;
  agencies: {
    total: number;
    active: number;
    newThisMonth: number;
    byPlan: { name: string; count: number }[];
    busiest: { id: string; name: string; orders: number; ordersThisMonth: number; customers: number }[];
  };
  usersByRole: Partial<Record<Role, number>>;
  orders: {
    total: number;
    today: number;
    thisMonth: number;
    byStatus: Partial<Record<OrderStatus, number>>;
    byMonth: { month: string; orders: number }[];
  };
  money: { orderValue: number; collected: number; udhar: number };
  cylinders: { delivered: number; full: number; empty: number };
  godowns: number;
}

export type DemoRequestStatus = "new" | "called" | "demo_given" | "joined" | "not_interested";
export type DemoOrdersPerDay = "under_20" | "20_to_100" | "over_100";

export interface DemoRequest {
  _id: string;
  name: string;
  agencyName: string;
  phone: string;
  ordersPerDay: DemoOrdersPerDay;
  source: "web" | "app";
  locale: Locale;
  status: DemoRequestStatus;
  note: string | null;
  requestedAt: string;
}

export interface Warehouse {
  _id: string;
  agency: string;
  name: string;
  address?: string;
  isDefault: boolean;
  isActive: boolean;
  filledStock: Record<string, number>;
  emptyStock: Record<string, number>;
  // Taken back from customers. Absent on older rows.
  faultyStock?: Record<string, number>;
}

export type CylinderProblemKind = "leak" | "valve" | "underweight" | "damaged" | "other";
export type CylinderProblemWish = "replacement" | "money";

export interface CylinderProblem {
  _id: string;
  order: string;
  customer: PopulatedRef<{ name: string; phone?: string; address?: string; location?: GeoPoint | null }>;
  agent: PopulatedRef<{ name: string; phone?: string }> | null;
  cylinderType: string;
  quantity: number;
  problem: CylinderProblemKind;
  note: string | null;
  wish: CylinderProblemWish;
  status: "reported" | "assigned" | "done" | "rejected";
  // The customer and the owner only.
  otp: string | null;
  decisionNote: string | null;
  creditAmount: number;
  createdAt: string;
}

export interface ReportCylinderProblem {
  orderId: string;
  cylinderType: string;
  quantity: number;
  problem: CylinderProblemKind;
  wish: CylinderProblemWish;
  note?: string;
}

export interface CylinderStates {
  filled: number;
  empty: number;
  faulty: number;
}

// GET /cylinder-stock: where every cylinder is now.
export interface CylinderOverview {
  types: {
    type: string;
    total: number;
    warehouses: CylinderStates;
    trucks: CylinderStates;
    customers: number;
    factory: number;
    // Since the agency records it.
    bought: number;
    givenBack: number;
  }[];
  agents: {
    _id: string;
    name: string;
    filled: Record<string, number>;
    empty: Record<string, number>;
    faulty: Record<string, number>;
  }[];
  // Those with the most. `customerCount` is everyone who has one.
  customers: { _id: string; name: string; quantities: Record<string, number> }[];
  customerCount: number;
}

export type CylinderHistoryGroup = "factory" | "agents" | "customers" | "warehouses" | "corrections";

export interface CylinderPlace {
  kind: "factory" | "warehouse" | "agent" | "customer";
  _id: string | null;
  name: string | null;
}

export interface CylinderHistoryRow {
  _id: string;
  at: string;
  type:
    | "purchased"
    | "given_back"
    | "filled_in"
    | "empty_out"
    | "faulty_out"
    | "transfer_in"
    | "transfer_out"
    | "order_dispatch"
    | "agent_spare_load"
    | "order_return"
    | "agent_empty_return"
    | "agent_filled_return"
    | "agent_faulty_return"
    | "manual_adjustment"
    | "delivered"
    | "collected"
    | "person_corrected";
  // Null for a correction. Its quantities carry a sign.
  from: CylinderPlace | null;
  to: CylinderPlace | null;
  filled: Record<string, number>;
  empty: Record<string, number>;
  faulty: Record<string, number>;
  factory: Record<string, number>;
  actor: { _id: string; name: string } | null;
  // Who said yes to collecting empties. The agent themselves: nobody else did.
  approvedBy: { _id: string; name: string } | null;
  order: string | null;
  note: string | null;
  // For the owner only.
  cost: { cylinders: number; gas: number; other: number } | null;
  refund: number | null;
}

export type OrderStatus =
  | "pending"
  | "assigned"
  | "pickedup"
  | "in-transit"
  | "partial-delivery"
  | "delivered"
  | "completed"
  | "cancelled";

export type PaymentStatus = "unpaid" | "partial-paid" | "paid";
// "advance": money the customer had paid ahead, taken from their khata.
export type PaymentMethod = "cash" | "upi" | "card" | "credit" | "advance";

/** Money the office took for an order just before closing it. */
export interface OrderSettlement {
  amount: number;
  method: Exclude<PaymentMethod, "credit" | "advance">;
  receiptNumber?: string;
}

export interface PaymentHistoryEntry {
  amount: number;
  method: PaymentMethod;
  receiptNumber?: string;
  collectedAt: string;
}

// One row of the admin Transactions/Payments feed — a single paymentHistory
// entry flattened out of an order, joined with that order's verification
// state. See OrdersService.listPayments.
export interface PaymentRecord {
  _id: string;
  order: string;
  orderStatus: OrderStatus;
  verified: boolean;
  consumer: { _id: string; name: string; phone?: string };
  deliveryAgent: { _id: string; name: string } | null;
  amount: number;
  method: PaymentMethod;
  receiptNumber?: string;
  collectedAt: string;
}

export type ClosedShortReason =
  | "customer_does_not_need"
  | "not_enough_stock"
  | "customer_will_reorder"
  | "wrong_quantity";

// The agent's request to carry more than the order. `quantity` is what was
// asked while pending, allowed once approved, loaded once loaded.
export interface ExtraLoad {
  status: "pending" | "approved" | "rejected" | "loaded";
  quantity: Record<string, number>;
  note: string | null;
  decidedBy: string | null;
}

export interface OrderRating {
  stars: number;
  note: string | null;
  ratedAt: string;
}

export interface AgentRatings {
  average: number | null;
  count: number;
  latest: (OrderRating & { order: string; customerName: string })[];
}

export type FailedVisitReason = "not_home" | "refused" | "wrong_address" | "no_money" | "other";

export interface Order {
  _id: string;
  agency: string;
  consumer: PopulatedRef<{
    name: string;
    phone?: string;
    address?: string;
    location?: GeoPoint | null;
    // On the order's own page only, not in lists.
    emptyInventory?: Record<string, number>;
    filledInventory?: Record<string, number>;
  }>;
  deliveryAgent: PopulatedRef<{ name: string; phone?: string; currentLocation?: AgentLocation | null }> | null;
  sourceWarehouse: PopulatedRef<{ name: string; address?: string }>;
  // Snapshot of the consumer's area at placement time (Delivery Pro's
  // area-wise performance breakdown) — null if the customer had no area set.
  area: string | null;
  quantity: Record<string, number>;
  originQuantity: Record<string, number>;
  // Per-cylinder-type price at order-placement time. Empty on orders placed
  // before this field existed — treat missing/empty as "unknown, fall back
  // to the order's flat amountRemaining".
  unitPrices: Record<string, number>;
  totalAmount: number;
  amountCollected: number;
  amountRemaining: number;
  // What the customer has paid ahead. On the order's own page only.
  customerAdvance?: number;
  paymentHistory: PaymentHistoryEntry[];
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  isDone: boolean;
  // Excess payment collected against this order (beyond what it owed) —
  // held here instead of reducing the customer's udhar balance until admin
  // verifies the order.
  pendingRepaymentAmount: number;
  customerVerifiedAt: string | null;
  adminVerifiedAt: string | null;
  // Read aloud by the customer to the delivery agent before a
  // delivery/partial-delivery can be recorded. Never present on an order
  // fetched by a delivery agent — the backend strips it from every
  // agent-facing response.
  deliveryOtp: string | null;
  createdAt: string;
  // Delivery Pro SLA — see backend Order schema. `priority: null` is
  // distinct from "normal" — no priority was ever set. `expectedDeliveryBy`
  // is an admin-entered explicit deadline (takes precedence over the
  // SLA-derived `promisedDeliveryBy`, which is null unless (a) an explicit
  // date was set or (b) SLA is enabled and a priority is set — see
  // OrdersService.computePromisedDeliveryBy). `delayFlaggedAt` is set once
  // by the delay-detection cron so an order past its deadline isn't
  // repeatedly re-flagged.
  priority: "normal" | "high" | "urgent" | null;
  expectedDeliveryBy: string | null;
  promisedDeliveryBy: string | null;
  delayFlaggedAt: string | null;
  // Delivery Pro delivery slots — the customer's proposed window at
  // placement (null if they didn't propose one). `slotConfirmedAt` is set
  // once admin/manager acts on it; whether it was confirmed-as-is or
  // adjusted is derived by comparing `expectedDeliveryBy` to
  // `requestedSlot.windowEnd`, not stored as its own field — see backend
  // OrdersService.confirmSlot.
  // The customer's opinion of the delivery. Always null for a delivery agent.
  rating?: OrderRating | null;
  requestedSlot: { windowStart: string; windowEnd: string } | null;
  slotConfirmedAt: string | null;
  // The agent reported at the door that the customer doesn't want the rest
  // of a part-delivered order — waiting for admin/manager to complete it.
  // Absent on orders placed before these two fields existed.
  restNotNeeded?: boolean;
  extraLoad?: ExtraLoad | null;
  // The agent asked the agency to complete it. `reason` is why the rest is not
  // coming, null when everything was delivered.
  completionRequest?: { status: "pending" | "rejected"; reason: ClosedShortReason | null; at: string } | null;
  // The agent was at the door but nobody took the cylinders. `waiting`: the
  // agency has not decided yet what happens next.
  failedVisit?: { reason: FailedVisitReason; note: string | null; at: string; count: number; waiting: boolean } | null;
  // Set when an order was completed with fewer cylinders than ordered.
  // originQuantity/totalAmount then hold what was delivered and billed; the
  // original figures live here.
  closedShort?: {
    orderedQuantity: Record<string, number>;
    orderedTotal: number;
    undeliveredQuantity: Record<string, number>;
    reason: ClosedShortReason;
    note: string | null;
    closedBy: string;
    closedAt: string;
  } | null;
}

export type PickupRequestStatus = "pending" | "approved" | "rejected";

export interface PickupRequest {
  _id: string;
  agency: string;
  agent: PopulatedRef<{ name: string; phone?: string }>;
  customer: PopulatedRef<{ name: string; phone?: string; address?: string }>;
  cylinderTypes: string[];
  snapshotQuantities: Record<string, number>;
  // How many the agent asked for. Empty on older requests: all of each size.
  requestedQuantities?: Record<string, number>;
  collectedQuantities: Record<string, number>;
  status: PickupRequestStatus;
  respondedAt: string | null;
  // The customer can't approve, so the office does.
  noPhone?: boolean;
  // Populated only in the agent's own list.
  answeredBy?: PopulatedRef<{ name: string }> | null;
  createdAt: string;
}

export interface NearbyOrder {
  order: Order;
  distanceKm: number | null;
}

export interface OrderTracking {
  status: OrderStatus;
  isActive: boolean;
  agent: { name: string; phone?: string; location: AgentLocation | null } | null;
  destination: GeoPoint | null;
}

// GET /orders/refill-due: customers who usually order around now.
export interface RefillDue {
  customer: { _id: string; name: string; phone?: string };
  lastDeliveredAt: string;
  usualGapDays: number;
  // Negative: the usual date is still ahead.
  daysLate: number;
}

// Delivery Pro — assisted assignment (advisory ranking, not auto-assignment;
// the admin still picks). Mirrors AgentSuggestion on the backend
// (modules/orders/services/agent-suggestion.service.ts).
export interface AgentSuggestion {
  agentId: string;
  agentName: string;
  agentPhone?: string;
  isActive: boolean;
  isAvailable: boolean;
  currentLocation: GeoPoint | null;
  activeOrderCount: number;
  cylindersAssigned: number;
  activeDelivery: { orderId: string; customerName: string } | null;
  // null = Managing Pro isn't on for this agency (attendance was never
  // tracked, so it's not a signal at all — distinct from "not working").
  isWorkingToday: boolean | null;
  hasRequiredStock: boolean | null;
  distanceKm: number | null;
  recommended: boolean;
}

export interface AssignmentSuggestions {
  order: { _id: string; customerName: string; quantity: Record<string, number>; customerLocation: GeoPoint | null };
  suggestions: AgentSuggestion[];
}

// Managing Pro
export type AttendanceRecordStatus = "present" | "late" | "absent" | "leave";
export type AttendanceSessionSource = "auto_first_open" | "manual";
export type ClockOutReason = "manual" | "end_of_day" | "unknown";

export interface AttendanceSession {
  clockInAt: string;
  clockInLocation: GeoPoint | null;
  clockOutAt: string | null;
  clockOutLocation: GeoPoint | null;
  source: AttendanceSessionSource;
  clockOutReason: ClockOutReason | null;
}

export interface AttendanceCorrection {
  field: string;
  oldValue: string | null;
  newValue: string | null;
  reason: string;
  changedBy: string;
  changedAt: string;
}

// One document per (agency, user, calendar day) — multiple sessions, not a
// single clock-in/out pair (see backend's 2026-09-18 attendance redesign).
export interface AttendanceRecord {
  _id: string;
  agency: string;
  user: PopulatedRef<{ name: string; phone?: string }>;
  date: string;
  sessions: AttendanceSession[];
  status: AttendanceRecordStatus;
  totalWorkingMinutes: number;
  corrections: AttendanceCorrection[];
  createdAt: string;
}

export interface AttendanceStatus {
  clockedIn: boolean;
  since: string | null;
  // True once the agent has manually clocked out at least once today — the
  // only case a manual "Clock In" button should show (the day's first
  // session is always automatic).
  canManuallyClockIn: boolean;
  sessionCount: number;
  totalWorkingMinutes: number;
}

export type AgentActivityEventType = "app_foreground" | "app_background" | "navigation_started" | "navigation_returned";

export interface AgentActivityEvent {
  _id: string;
  type: AgentActivityEventType;
  at: string;
  relatedOrder: string | null;
}

export interface InactivityGap {
  from: string;
  to: string;
  reason: "navigation" | null;
  relatedOrderId: string | null;
}

export interface AttendanceActivityTimeline {
  date: string;
  status: AttendanceRecordStatus | null;
  sessions: AttendanceSession[];
  totalWorkingMinutes: number;
  appActiveMinutes: number;
  events: AgentActivityEvent[];
  inactivityGaps: InactivityGap[];
}

export interface AttendanceCalendarDay {
  date: string;
  status: AttendanceRecordStatus;
  totalWorkingMinutes: number;
  sessionCount: number;
}

export interface Shift {
  _id: string;
  agency: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  isActive: boolean;
  createdAt: string;
}

export type PerformanceTargetPeriod = "daily" | "weekly" | "monthly";

export interface PerformanceTarget {
  _id: string;
  agency: string;
  user: string;
  metricKey: string;
  period: PerformanceTargetPeriod;
  targetValue: number;
  periodStart: string;
  periodEnd: string;
  actualValue: number;
  achievementPercent: number;
  createdAt: string;
}

export type OrderEventType =
  | "created"
  | "assigned"
  | "reassigned"
  | "picked_up"
  | "pickup_confirmed"
  | "slot_confirmed"
  | "in_transit"
  | "delivered"
  | "partial_delivery"
  | "completed_partial"
  | "completed_by_agent"
  | "completion_requested"
  | "completion_rejected"
  | "extra_load_requested"
  | "extra_load_approved"
  | "extra_load_rejected"
  | "loaded_more"
  | "visit_failed"
  | "visit_again"
  | "location_saved"
  | "cancelled"
  | "payment_recorded"
  | "customer_verified"
  | "admin_verified";

export interface OrderEvent {
  _id: string;
  agency: string;
  order: string;
  type: OrderEventType;
  actor: PopulatedRef<{ name: string; role: Role }> | null;
  note?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type RepaymentMethod = "cash" | "upi" | "card";
export type LedgerEntryType = "udhar_given" | "payment_received" | "order_credit_charge" | "advance_used" | "adjustment";

export interface LedgerEntry {
  _id: string;
  agency: string;
  customer: PopulatedRef<{ name: string; phone?: string }>;
  type: LedgerEntryType;
  amount: number;
  relatedOrder: string | null;
  note?: string;
  // How a repayment was paid. Null or absent on other and older entries.
  method?: RepaymentMethod | null;
  createdBy: PopulatedRef<{ name: string }>;
  balanceAfter: number;
  createdAt: string;
}

/** Oldest entry first. */
export interface PeriodStatement {
  openingBalance: number;
  closingBalance: number;
  entries: LedgerEntry[];
}

export interface LedgerStatement {
  currentBalance: number;
  udharLimit: number | null;
  entries: LedgerEntry[];
}

export type NotificationType =
  | "order_placed"
  | "order_assigned"
  | "delivery_started"
  | "delivery_completed"
  | "delivery_delayed"
  | "delivery_verified"
  | "order_completed"
  | "payment_received"
  | "udhar_given"
  | "udhar_overdue"
  | "credit_limit_exceeded"
  | "low_stock"
  | "pickup_requested"
  | "pickup_approved"
  | "pickup_rejected"
  | "handover_submitted"
  | "handover_settled"
  | "manager_approval_requested"
  | "manager_action_decided"
  | "general";

// GET /approvals: requests that wait for the reader's own answer, newest first.
interface ApprovalOf<Kind extends string, Subject> {
  ref: string;
  kind: Kind;
  requestedAt: string;
  subject: Subject;
}
export type OfficeApproval =
  | ApprovalOf<"completion" | "extra_load" | "delivery_slot", Order>
  | ApprovalOf<"manager_action", PendingManagerAction>
  | ApprovalOf<"cylinder_problem", CylinderProblem>
  | ApprovalOf<"handover", AgentHandover>
  | ApprovalOf<"pickup", PickupRequest>;
export type CustomerApproval = ApprovalOf<"pickup", PickupRequest>;

export interface Approvals<Approval> {
  data: Approval[];
  total: number;
}

export interface AppNotification {
  _id: string;
  agency: string;
  recipient: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedOrder: string | null;
  relatedCustomer: string | null;
  isRead: boolean;
  createdAt: string;
}

// Money an agent took, by how it was paid. `credit` is udhar, not money.
export type CollectedByMethod = Record<PaymentMethod, number>;

// Cash an agent brings back: what they declared, then what the agency counted.
export interface AgentHandover {
  _id: string;
  agent: PopulatedRef<{ name: string }> | null;
  status: "submitted" | "settled";
  declaredCash: number | null;
  submittedAt: string | null;
  // From recorded payments, never from what the agent declared.
  expectedCash: number;
  countedCash: number | null;
  reason: string | null;
  // Only on older handovers.
  empties: Record<string, number>;
  settledBy: PopulatedRef<{ name: string }> | null;
  settledAt: string | null;
  date: string | null;
}

// Udhar an agent took, for the owner to check.
export interface UdharTaken {
  _id: string;
  customer: { _id: string; name: string } | null;
  amount: number;
  method: RepaymentMethod;
  at: string;
  // Why the app's message can't have reached the customer. Null: it could.
  notTold: "no_phone" | "no_app" | null;
}

export interface DayCloseAgent {
  agent: { _id: string; name: string };
  cash: number;
  collectedToday: CollectedByMethod;
  // Not counted yet, or taken today. Newest first.
  udharTaken: UdharTaken[];
  filledInventory: Record<string, number>;
  emptyInventory: Record<string, number>;
  faultyInventory: Record<string, number>;
  waiting: AgentHandover | null;
}

export interface DayCloseToday {
  // "YYYY-MM-DD", in Indian time.
  date: string;
  closedAt: string | null;
  collected: CollectedByMethod;
  cashWithAgents: number;
  agents: DayCloseAgent[];
  settled: AgentHandover[];
}

export interface MyDayClose {
  date: string;
  cash: number;
  collectedToday: CollectedByMethod;
  waiting: AgentHandover | null;
  recent: AgentHandover[];
}

export interface BusinessDay {
  _id: string;
  date: string;
  handovers: number;
  expectedCash: number;
  countedCash: number;
  closedAt: string | null;
}

export interface DispatchLane {
  agent: { _id: string; name: string; phone: string };
  isAvailable: boolean;
  // null when the plan has no attendance.
  clockedIn: boolean | null;
  filledInventory: Record<string, number>;
  needed: Record<string, number>;
  stops: Order[];
}

export interface DispatchBoard {
  waiting: Order[];
  waitingTotal: number;
  lanes: DispatchLane[];
}

export interface SearchPerson {
  _id: string;
  name: string;
  phone: string | null;
}

export interface SearchResults {
  orders: {
    _id: string;
    status: OrderStatus;
    customerName: string | null;
    quantity: Record<string, number>;
    totalAmount: number;
    createdAt: string | null;
  }[];
  customers: SearchPerson[];
  agents: SearchPerson[];
}

export interface AnalyticsDashboard {
  range: { from: string; to: string };
  kpis: {
    totalOrders: number;
    pendingOrders: number;
    activeDeliveries: number;
    completedDeliveries: number;
    pendingVerification: number;
    revenue: number;
    udharOutstanding: number;
    cylindersInStock: number;
  };
  ordersByStatus: Record<string, number>;
  revenue: { totalCollected: number; totalOrdered: number };
  counts: { consumers: number; deliveryAgents: number; warehouses: number };
  warehouses: Warehouse[];
  udhar: { totalOutstanding: number; customersWithBalance: number };
  lowStock: { cylinderType: string; filledStock: number; threshold: number }[];
  ordersOverTime: { date: string; orders: number; revenue: number }[];
  cylinderDemand: { cylinderType: string; quantity: number }[];
  paymentVsUdhar: Record<string, number>;
  topCustomers: { customerId: string; name: string; phone?: string; orderCount: number; totalSpent: number }[];
  agentPerformance: { agentId: string; name: string; deliveredCount: number; totalCollected: number }[];
}

export interface PeriodSummary {
  orders: number;
  revenue: number;
  newCustomers: number;
  cylindersOrdered: number;
}

export interface PeriodComparison {
  currentRange: { from: string; to: string };
  previousRange: { from: string; to: string };
  current: PeriodSummary;
  previous: PeriodSummary;
  // null = no baseline in the previous period to compare against ("new").
  changePct: Record<keyof PeriodSummary, number | null>;
}

// --- Intelligence Pro ---------------------------------------------------

export type ComparisonDirection = "increase" | "decrease" | "unchanged" | "insufficient_data";

export interface MetricComparison {
  current: number;
  previous: number | null;
  changePct: number | null;
  direction: ComparisonDirection;
}

export type InsightSeverity = "info" | "warning" | "critical";
export type InsightStatus = "open" | "dismissed" | "actioned";
export type InsightCategory = "sales" | "customer" | "delivery" | "attendance" | "inventory" | "agent" | "other";

export interface GeneratedInsight {
  type: string;
  severity: InsightSeverity;
  message: string;
  recommendedAction?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
}

export interface InsightAction extends GeneratedInsight {
  _id: string;
  category: InsightCategory;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  status: InsightStatus;
  generatedAt: string;
  actionedAt: string | null;
  actionedBy: string | null;
}

export interface ReportPeriod {
  from: string;
  to: string;
}

export interface BusinessReport {
  type: "business";
  period: ReportPeriod;
  previousPeriod: ReportPeriod | null;
  sales: {
    orders: MetricComparison;
    revenue: MetricComparison;
    cylindersOrdered: MetricComparison;
  };
  customers: {
    newCustomers: MetricComparison;
    activeCustomers: number;
    inactiveCustomers: { customerId: string; name: string; daysSinceLastOrder: number }[];
    topCustomers: { customerId: string; name: string; phone?: string; orderCount: number; totalSpent: number }[];
  };
  payments: {
    collections: number;
    outstandingUdharNow: number;
    netUdharChange: MetricComparison;
    paymentVsUdhar: Record<string, number>;
  };
  delivery: {
    statusBreakdown: Record<string, number>;
    agentPerformance: { agentId: string; name: string; deliveredCount: number; totalCollected: number }[];
    performance: {
      ordersAssigned: number;
      delayedCount: number;
      reassignedCount: number;
      delayedRate: number;
      reassignmentRate: number;
    } | null;
  };
  inventory: {
    cylindersInStock: number;
    lowStock: { cylinderType: string; filledStock: number; threshold: number }[];
    cylinderDemand: { cylinderType: string; quantity: number }[];
    adjustments: {
      totalAdjustments: number;
      netDeltaByType: Record<string, number>;
      frequentTargets: { targetId: string; targetType: "agent" | "customer"; name: string; adjustmentCount: number }[];
    } | null;
  };
  management: {
    agents: {
      agentId: string;
      name: string;
      daysPresent: number;
      attendanceRate: number;
      totalWorkingMinutes: number;
      targets: { metricKey: string; targetValue: number; actualValue: number; achievementPercent: number }[];
    }[];
  } | null;
  insights: GeneratedInsight[];
}

export interface CustomerReport {
  type: "customer";
  entity: { customerId: string; name: string; phone?: string; status: string };
  period: ReportPeriod;
  previousPeriod: ReportPeriod | null;
  orders: {
    total: MetricComparison;
    cylinders: MetricComparison;
    avgCylindersPerOrder: MetricComparison;
    statusBreakdown: Record<string, number>;
    previousStatusBreakdown: Record<string, number>;
  };
  financial: {
    totalBilled: number;
    totalCollected: number;
    outstandingUdhar: number;
    udharLimit: number | null;
    netUdharChange: MetricComparison;
  };
  delivery: { completed: number; partial: number; cancelled: number };
  trend: { date: string; orders: number; amount: number }[];
  cylinderDemand: { cylinderType: string; quantity: number }[];
  orderingPattern: {
    preferredCylinderType: string | null;
    avgIntervalDays: number | null;
    mostCommonWeekday: string | null;
  };
  insights: GeneratedInsight[];
}

export interface AgentReport {
  type: "agent";
  entity: { agentId: string; name: string; phone?: string };
  period: ReportPeriod;
  previousPeriod: ReportPeriod | null;
  delivery: {
    ordersAssigned: MetricComparison;
    cylindersDelivered: MetricComparison;
    completed: number;
    partial: number;
    cancelled: number;
    completionRate: MetricComparison;
    statusBreakdown: Record<string, number>;
    totalCollected: number;
  };
  attendance: { daysPresent: number; periodDays: number; attendanceRate: number; totalWorkingMinutes: number } | null;
  targets: { metricKey: string; period: string; targetValue: number; actualValue: number; achievementPercent: number }[];
  trend: { date: string; orders: number; amount: number }[];
  insights: GeneratedInsight[];
}

// --- Delivery Pro: manual inventory adjustment --------------------------

export type InventoryAdjustmentTargetType = "agent" | "customer";
export type InventoryStockType = "filled" | "empty";

export interface InventoryAdjustmentLine {
  cylinderType: string;
  stockType: InventoryStockType;
  quantityBefore: number;
  delta: number;
  quantityAfter: number;
}

export interface InventoryAdjustment {
  _id: string;
  agency: string;
  targetType: InventoryAdjustmentTargetType;
  target: PopulatedRef<{ name: string }>;
  warehouse: PopulatedRef<{ name: string }> | null;
  changes: InventoryAdjustmentLine[];
  reason: string;
  adjustWarehouse: boolean;
  performedBy: PopulatedRef<{ name: string }>;
  createdAt: string;
}

// --- Delivery Pro: exception center & performance metrics ---------------

export type OrderPriority = "normal" | "high" | "urgent" | null;

export interface ExceptionOrderRow {
  _id: string;
  consumerName: string;
  deliveryAgentName: string | null;
  status: string;
  priority: OrderPriority;
  promisedDeliveryBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryExceptions {
  unassignedOrders: ExceptionOrderRow[];
  delayedOrders: ExceptionOrderRow[];
  approachingSlaOrders: ExceptionOrderRow[];
  recentFailedOrPartial: ExceptionOrderRow[];
  unavailableAgentsWithActiveOrders: { agentId: string; name: string; activeOrderCount: number }[];
  overloadedAgents: { agentId: string; name: string; activeOrderCount: number }[];
}

export interface AgentPerformanceMetrics {
  ordersAssigned: number;
  delivered: number;
  partial: number;
  cancelled: number;
  successfulDeliveryRate: number;
  partialDeliveryRate: number;
  failedDeliveryRate: number;
  avgCompletionMinutes: number | null;
  onTimeDeliveryRate: number | null;
  delayedCount: number;
  reassignedCount: number;
}

export interface AreaPerformanceRow {
  // null = orders whose customer had no area set at placement time.
  area: string | null;
  ordersAssigned: number;
  delivered: number;
  cancelled: number;
  delayedCount: number;
  successfulDeliveryRate: number;
  delayedRate: number;
  onTimeDeliveryRate: number | null;
  avgCompletionMinutes: number | null;
}

export type CustomerImportProblem =
  | "NAME_MISSING"
  | "PHONE_MISSING"
  | "PHONE_INVALID"
  | "PHONE_REPEATED"
  | "PHONE_EXISTS"
  | "EMAIL_INVALID"
  | "EMAIL_REPEATED"
  | "EMAIL_EXISTS"
  | "UDHAR_INVALID"
  | "TEXT_TOO_LONG"
  | "TEXT_UNREADABLE"
  | "NOT_SAVED";

export interface CustomerImportRow {
  line: number;
  name: string;
  phone: string;
  address: string;
  area: string;
  email: string;
  udhar: number;
  problems: CustomerImportProblem[];
}

export interface CustomerImportPreview {
  rows: CustomerImportRow[];
  ready: number;
  // Null: the plan has no limit.
  freePlaces: number | null;
  ignoredColumns: string[];
  udharIgnored: boolean;
}

export interface CustomerImportResult {
  imported: number;
  skipped: CustomerImportRow[];
}
