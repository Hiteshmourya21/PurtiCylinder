import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

export type AgencyDocument = HydratedDocument<Agency>;

// Printed on tax invoices. The rates are the agency's own: the app never
// assumes one. Prices already include the tax.
@Schema({ _id: false })
export class GstConfig {
  @Prop({ type: String, required: true })
  gstin: string;

  @Prop({ type: String, required: true })
  legalName: string;

  @Prop({ type: String, required: true })
  address: string;

  @Prop({ type: String, default: 'INV' })
  invoicePrefix: string;

  @Prop({ type: [Object], default: () => [] })
  rates: { cylinderType: string; hsn: string; ratePercent: number }[];
}

export const GstConfigSchema = SchemaFactory.createForClass(GstConfig);

// Per-agency configurable business rules — replaces the old backend's
// hardcoded cylinder-type/pricing-formula constants so onboarding a new
// agency never requires a code change.
//
// Must be its own @Schema() (not just a plain class with @Prop() fields) —
// without that, @nestjs/mongoose has no sub-schema to cast the nested
// `Agency.config` object through, and every field default below silently
// never applies (agency.config comes back `undefined`, not `{}`).
// minimize: false — defaultCylinderPrices starts as {} for a fresh agency;
// Mongoose silently drops empty-object fields on save otherwise (see
// User's schema note in modules/users/schemas/user.schema.ts).
@Schema({ _id: false, minimize: false })
export class AgencyConfig {
  @Prop({ type: [String], default: ['14.2'] })
  cylinderTypes: string[]; // sizes in kg, as strings (used as Map keys everywhere)

  @Prop({ default: 'per-type' })
  pricingMode: 'per-type' | 'flat';

  @Prop({ type: Object, default: () => ({}) })
  defaultCylinderPrices: Record<string, number>; // fallback price per cylinder type when a customer has no override

  @Prop({ default: 0 })
  defaultUdharLimit: number; // default per-customer credit ceiling (0 = udhar disabled by default)

  // Null: the agency issues no tax invoices.
  @Prop({ type: GstConfigSchema, default: null })
  gst: GstConfig | null;

  @Prop({ default: 'INR' })
  currency: string;

  @Prop({ default: 'en' })
  defaultLocale: 'en' | 'hi';

  // A warehouse's stock for a cylinder type at or below this is "low stock"
  // for dashboard alerts/analytics. One agency-wide number rather than
  // per-type thresholds — simplest thing that's still useful; revisit if an
  // agency actually asks for per-type control.
  @Prop({ default: 10 })
  lowStockThreshold: number;

  // May an agent load more cylinders than the order says? Extra ones are
  // truck stock, never billed to the order. See OrdersService.markPickedUp.
  @Prop({ type: String, enum: ['off', 'approval', 'allowed'], default: 'off' })
  extraLoadMode: 'off' | 'approval' | 'allowed';

  // May an agent complete an order after delivering all or part of it, alone or
  // once the office approves? See OrdersService.completeByAgent.
  @Prop({ type: String, enum: ['off', 'approval', 'allowed'], default: 'off' })
  agentCompleteMode: 'off' | 'approval' | 'allowed';

  // May an agent collect empties from a customer who can't approve it in the
  // app, alone or once the office approves? See PickupRequestsService.create.
  @Prop({ type: String, enum: ['off', 'approval', 'allowed'], default: 'approval' })
  pickupWithoutPhoneMode: 'off' | 'approval' | 'allowed';

  // May an agent take an unassigned order without asking? See OrdersService.takeOrder.
  @Prop({ default: false })
  agentsCanTakeOrders: boolean;

  // May an agent give the customer more than the order says, from spare
  // cylinders on the truck? They go on the order's bill. See OrdersService.deliver.
  @Prop({ default: false })
  agentsCanSellExtra: boolean;

  // May an agent take spare cylinders from a warehouse without an order?
  // See OrdersService.loadSpare.
  @Prop({ default: false })
  agentsCanLoadSpare: boolean;

  // May an agent take udhar money from a customer? Cash then counts as cash
  // the agent holds. See LedgerService.collectByAgent.
  @Prop({ default: true })
  agentsCanCollectUdhar: boolean;

  // May a customer cancel an order that nobody has loaded yet? See
  // OrdersService.cancelByCustomer.
  @Prop({ default: true })
  customersCanCancel: boolean;

  // How long after a delivery a customer can report a faulty cylinder. The
  // office can always. See CylinderProblemsService.
  @Prop({ default: 7 })
  problemReportDays: number;

  // The number customers call. The agency's own, shown to all its customers.
  @Prop({ type: String, default: null })
  customerPhone: string | null;

  // Where customers pay by UPI, shown as a QR to the agency's own agents and
  // customers. Business details, not PII. Null until the owner adds one.
  @Prop({ type: String, default: null })
  upiId: string | null;

  // The name on that account. Null: the agency's name is used.
  @Prop({ type: String, default: null })
  upiPayeeName: string | null;

  // The language of the owner's daily summary email. Null: no email.
  @Prop({ type: String, enum: ['en', 'hi', null], default: null })
  dailySummaryEmail: 'en' | 'hi' | null;

  // Delivery Pro SLA — whether a promisedDeliveryBy deadline gets computed
  // at all for a priority-only order (an explicit expectedDeliveryBy on the
  // order always takes precedence regardless of this flag — see
  // Order.promisedDeliveryBy's own comment). Minutes are per Order.priority.
  // Computed once at assignment time (OrdersService.assignDeliveryAgent)
  // into Order.promisedDeliveryBy; changing this later never retroactively
  // touches already-assigned orders. Defaults enabled=true to preserve the
  // behavior every deliveryPro agency already had before "SLA disabled"
  // became a distinct choice (2026-09-19).
  @Prop({
    type: Object,
    default: () => ({ enabled: true, normal: 240, high: 120, urgent: 60 }),
  })
  defaultSlaMinutes: { enabled: boolean } & Record<'normal' | 'high' | 'urgent', number>;
}

export const AgencyConfigSchema = SchemaFactory.createForClass(AgencyConfig);

// Must be its own @Schema() + SchemaFactory.createForClass, same reasoning
// as AgencyConfig above — a plain class with no schema (like OrderEvent's
// PaymentHistoryEntry) works fine for a plain embedded array, but a `ref`
// inside an array item is only resolvable by populate('activeAddOns.addOn')
// when the array item is a real Mongoose subdocument schema. Without this,
// populate silently no-ops (leaves `addOn` as the raw ObjectId) instead of
// throwing, which makes the bug easy to miss.
@Schema({ _id: false })
export class ActiveAddOn {
  @Prop({ type: SchemaTypes.String, ref: 'AddOn', required: true })
  addOn: string;

  @Prop({ default: () => new Date() })
  assignedAt: Date;
}

export const ActiveAddOnSchema = SchemaFactory.createForClass(ActiveAddOn);

// minimize: false — planOverrides/theme both start as {} for a fresh
// agency; see the note on AgencyConfig above / User's schema.
@Schema({ timestamps: true, minimize: false })
export class Agency {
  // The agency's own _id doubles as the ID prefix for every entity it owns
  // (e.g. "purti" -> "purti-u-000001") — see
  // common/identifiers/id-generator.service.ts. Either a platform-admin-set
  // custom value or an auto-generated "ag{seq}"; never Mongo's auto ObjectId.
  @Prop({ type: String })
  _id: string;

  @Prop({ required: true, unique: true, trim: true })
  name: string;

  @Prop({ type: SchemaTypes.String, ref: 'User', required: true })
  owner: string;

  @Prop({ type: SchemaTypes.String, ref: 'Plan' })
  plan: string | null;

  // Per-agency overrides layered on top of the assigned Plan's limits/features
  // when resolving effective configuration (see AgencyService.resolveConfiguration).
  @Prop({ type: Object, default: () => ({}) })
  planOverrides: { limits?: Record<string, number>; features?: Record<string, boolean> };

  @Prop({ enum: ['active', 'suspended'], default: 'active' })
  subscriptionStatus: 'active' | 'suspended';

  // Next yearly maintenance payment (Plan.maintenancePrice). Null when the
  // plan has none. Moved by the platform team; nothing is suspended on it.
  @Prop({ type: Date, default: null })
  maintenanceDueAt: Date | null;

  // The last day (YYYY-MM-DD, India) a summary email was claimed for. See DailySummaryService.
  @Prop({ type: String, default: null })
  dailySummaryFor: string | null;

  // Distinct from subscriptionStatus: archiving always implies suspended,
  // but an operator can suspend (e.g. for non-payment) without archiving.
  // Set only by AgenciesService.archive(); cleared only by reactivate().
  @Prop({ default: false })
  isArchived: boolean;

  // Add-ons are purchased independently of the agency's Plan — each unlocks
  // one feature key (see AgenciesService.resolveFeaturesWithAddOns). Factory
  // default, not a bare `[]` literal, for the same minimize:false-adjacent
  // reason documented throughout this schema.
  @Prop({ type: [ActiveAddOnSchema], default: () => [] })
  activeAddOns: ActiveAddOn[];

  @Prop({ type: AgencyConfigSchema, default: () => ({}) })
  config: AgencyConfig;

  // Sparse overrides on top of DEFAULT_THEME (see common/theme/default-theme.ts)
  // — an agency only needs to store the handful of tokens it actually
  // customizes (usually just `primary`). Gated behind the `whiteLabel` plan
  // feature for editing; anyone can still resolve/view the effective theme.
  @Prop({ type: Object, default: () => ({}) })
  theme: { light?: Record<string, string>; dark?: Record<string, string> };
}

export const AgencySchema = SchemaFactory.createForClass(Agency);
