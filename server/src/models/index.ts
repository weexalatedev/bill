import { Schema, model, type InferSchemaType } from 'mongoose';
import type {
  Account,
  AssetSlice,
  Invoice,
  MonthlyPoint,
  OptimisationAction,
  Site,
} from '../types.js';

/**
 * Every document is scoped to a Clerk owner (`clerk:<userId>`). Both the web
 * and mobile clients resolve to the same owner when signed into the same
 * account, which keeps the two apps in sync.
 */
const baseFields = {
  ownerId: { type: String, required: true },
} as const;

const schemaOptions = {
  versionKey: false,
  /** Disable Mongoose's virtual `id`, our domain already carries a string `id`. */
  id: false,
  toJSON: {
    transform(_doc: unknown, ret: Record<string, unknown>) {
      delete ret._id;
      delete ret.ownerId;
      return ret;
    },
  },
} as const;

// ── Sites ─────────────────────────────────────────────────────────────────────
const siteSchema = new Schema(
  {
    ...baseFields,
    id: { type: String, required: true },
    name: { type: String, required: true },
    city: String,
    region: String,
    type: String,
    annualSpend: Number,
    monthActual: Number,
    monthExpected: Number,
    meterType: String,
    status: String,
    postcode: String,
    loads: [String],
    lastSynced: String,
    /** How much real consumption data we hold for this site. */
    dataQuality: {
      consumption: { type: String, default: 'none' },
      coveragePct: { type: Number, default: 0 },
      lastReadingAt: String,
    },
  },
  schemaOptions,
);
siteSchema.index({ ownerId: 1, id: 1 }, { unique: true });
export const SiteModel = model('Site', siteSchema);

// ── Invoices ──────────────────────────────────────────────────────────────────
const billIssueSchema = new Schema(
  {
    type: String,
    detail: String,
    impact: Number,
  },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    ...baseFields,
    id: { type: String, required: true },
    siteId: { type: String, required: true },
    supplier: String,
    period: String,
    consumptionKwh: Number,
    unitRateP: Number,
    standingChargeP: Number,
    total: Number,
    status: String,
    issues: [billIssueSchema],
  },
  schemaOptions,
);
invoiceSchema.index({ ownerId: 1, id: 1 }, { unique: true });
export const InvoiceModel = model('Invoice', invoiceSchema);

// ── Optimisation actions ──────────────────────────────────────────────────────
const actionSchema = new Schema(
  {
    ...baseFields,
    id: { type: String, required: true },
    title: { type: String, required: true },
    asset: String,
    siteId: String,
    fromSchedule: String,
    toSchedule: String,
    monthlySaving: Number,
    confidence: Number,
    status: String,
    rationale: String,
  },
  schemaOptions,
);
actionSchema.index({ ownerId: 1, id: 1 }, { unique: true });
export const ActionModel = model('Action', actionSchema);

// ── Monthly history / asset mix / account (one doc per owner) ──────────────────
const monthlySchema = new Schema(
  {
    ...baseFields,
    month: String,
    actual: Number,
    expected: Number,
  },
  schemaOptions,
);
monthlySchema.index({ ownerId: 1, month: 1 }, { unique: true });
export const MonthlyModel = model('MonthlyPoint', monthlySchema);

const assetMixSchema = new Schema(
  {
    ...baseFields,
    asset: String,
    kwh: Number,
    spend: Number,
  },
  schemaOptions,
);
assetMixSchema.index({ ownerId: 1, asset: 1 }, { unique: true });
export const AssetMixModel = model('AssetSlice', assetMixSchema);

const accountSchema = new Schema(
  {
    ...baseFields,
    name: String,
    planId: String,
    sites: Number,
    contractStart: String,
    performanceFeePct: Number,
    flexibilitySharePct: Number,
    controlMode: { type: String, default: 'Approve' },
    /** Captured during onboarding, used for pricing and cap-region benchmarking. */
    postcode: String,
    /** Ofgem price-cap region id resolved from the postcode. */
    region: String,
    onboarded: { type: Boolean, default: false },
    /** Demo only: contracts + budgets sample data has been written once. */
    insightsSeeded: { type: Boolean, default: false },
    /**
     * Subscription state machine. `none` has never subscribed; `pending` chose a
     * plan but has not paid; `payment_pending` has a checkout in flight;
     * `active` paid and verified; `failed` last payment failed; `cancelled` will
     * lapse at period end; `expired` lapsed.
     */
    subscriptionStatus: { type: String, default: 'none' },
    /** `monthly` (README) or `annual` once an annual price exists. */
    billingPeriod: { type: String, default: 'monthly' },
    /** Capacity snapshot, copied from the plan at activation. */
    siteLimit: Number,
    siteLimitSource: String,
    currentPeriodStart: String,
    currentPeriodEnd: String,
    /** Cancel at period end — access is kept until `currentPeriodEnd`. */
    cancelAtPeriodEnd: { type: Boolean, default: false },
    /** A chosen upgrade/downgrade that has not been paid for yet. */
    pendingPlanId: String,
    pendingBillingPeriod: String,
    lastPaymentId: String,
    stripeCustomerId: String,
    stripeSubscriptionId: String,
  },
  schemaOptions,
);
accountSchema.index({ ownerId: 1 }, { unique: true });
export const AccountModel = model('Account', accountSchema);

// ── Payments (one row per checkout attempt — the payment history) ─────────────
const paymentSchema = new Schema(
  {
    ...baseFields,
    id: { type: String, required: true },
    planId: { type: String, required: true },
    billingPeriod: { type: String, default: 'monthly' },
    /** `stripe` or `dev` (labelled test mode when Stripe is unconfigured). */
    provider: { type: String, required: true },
    /** Provider-side reference (Stripe session id, or our own dev reference). */
    providerRef: { type: String, required: true },
    /** Webhook event that settled this payment, for audit + replay safety. */
    providerEventId: String,
    amountPence: { type: Number, required: true },
    currency: { type: String, default: 'GBP' },
    /** `pending` → `succeeded` | `failed` | `cancelled`. Terminal once settled. */
    status: { type: String, default: 'pending' },
    description: String,
    failureReason: String,
    createdAt: { type: String, default: () => new Date().toISOString() },
    paidAt: String,
  },
  schemaOptions,
);
paymentSchema.index({ ownerId: 1, id: 1 }, { unique: true });
/** One payment per provider reference — makes webhook replays harmless. */
paymentSchema.index({ providerRef: 1 }, { unique: true });
export const PaymentModel = model('Payment', paymentSchema);

// ── Webhook events (idempotency ledger for provider callbacks) ────────────────
const webhookEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: String,
    receivedAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false },
);
export const WebhookEventModel = model('WebhookEvent', webhookEventSchema);

// ── Dev-auth users (only used when Clerk is not configured) ──────────────────
const devUserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true },
    name: String,
    /** scrypt hash; dev auth only, never used when Clerk is configured. */
    passwordHash: { type: String, required: true },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false },
);
export const DevUserModel = model('DevUser', devUserSchema);

// ── Half-hourly consumption ───────────────────────────────────────────────────
const consumptionSchema = new Schema(
  {
    ...baseFields,
    siteId: { type: String, required: true },
    /** Start of the settlement period (30 minutes). */
    from: { type: Date, required: true },
    kwh: { type: Number, required: true },
  },
  schemaOptions,
);
consumptionSchema.index({ ownerId: 1, siteId: 1, from: 1 }, { unique: true });
export const ConsumptionModel = model('Consumption', consumptionSchema);

// ── Uploaded documents (Cloudflare R2 objects) ─────────────────────────────────
const uploadSchema = new Schema(
  {
    ...baseFields,
    id: { type: String, required: true },
    key: { type: String, required: true },
    filename: String,
    contentType: String,
    size: Number,
    url: String,
    invoiceId: String,
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  schemaOptions,
);
uploadSchema.index({ ownerId: 1, id: 1 }, { unique: true });
export const UploadModel = model('Upload', uploadSchema);

// ── Budgets (one per site, or `portfolio`, per financial year) ────────────────
const budgetSchema = new Schema(
  {
    ...baseFields,
    /** A site id, or `portfolio` for the whole-business budget. */
    scope: { type: String, required: true },
    /** Financial year label, e.g. `2026`. */
    year: { type: String, required: true },
    annualGbp: { type: Number, required: true },
    /** Alert when the forecast exceeds the budget by more than this %. */
    alertThresholdPct: { type: Number, default: 5 },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  schemaOptions,
);
budgetSchema.index({ ownerId: 1, scope: 1, year: 1 }, { unique: true });
export const BudgetModel = model('Budget', budgetSchema);

// ── Supply contracts (renewals are where SMEs lose the most money) ────────────
const contractSchema = new Schema(
  {
    ...baseFields,
    id: { type: String, required: true },
    siteId: { type: String, required: true },
    supplier: { type: String, required: true },
    fuel: { type: String, default: 'Electricity' },
    /** `fixed`, `flexible`, `deemed` (out of contract) or `pass-through`. */
    tariffType: { type: String, default: 'fixed' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    unitRateP: Number,
    standingChargeP: Number,
    /** Days of notice the supplier needs before the end date. */
    noticeDays: { type: Number, default: 30 },
    annualKwh: Number,
    reference: String,
    notes: String,
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  schemaOptions,
);
contractSchema.index({ ownerId: 1, id: 1 }, { unique: true });
export const ContractModel = model('Contract', contractSchema);

// ── Alert acknowledgements (alerts are derived; only the ack is stored) ───────
const alertAckSchema = new Schema(
  {
    ...baseFields,
    alertId: { type: String, required: true },
    ackedAt: { type: String, default: () => new Date().toISOString() },
  },
  schemaOptions,
);
alertAckSchema.index({ ownerId: 1, alertId: 1 }, { unique: true });
export const AlertAckModel = model('AlertAck', alertAckSchema);

export type SiteDoc = InferSchemaType<typeof siteSchema> & Site;
export type InvoiceDoc = InferSchemaType<typeof invoiceSchema> & Invoice;
export type ActionDoc = InferSchemaType<typeof actionSchema> & OptimisationAction;
export type MonthlyDoc = InferSchemaType<typeof monthlySchema> & MonthlyPoint;
export type AssetMixDoc = InferSchemaType<typeof assetMixSchema> & AssetSlice;
export type AccountDoc = InferSchemaType<typeof accountSchema> & Account;
