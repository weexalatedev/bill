/**
 * Models — backed by Cloudflare D1 through the small Mongoose-compatible layer
 * in `store.ts`. No MongoDB driver is used anywhere in the API.
 */
import type {
  Account,
  AssetSlice,
  Invoice,
  MonthlyPoint,
  OptimisationAction,
  Site,
} from '../types.js';
import { createModel, type Model } from './store.js';

export { setD1Database, type D1DatabaseLike } from './store.js';

export const SiteModel: Model<any> = createModel<Site>('sites');
export const InvoiceModel: Model<any> = createModel<Invoice>('invoices');
export const ActionModel: Model<any> = createModel<OptimisationAction>('actions');
export const MonthlyModel: Model<any> = createModel<MonthlyPoint>('monthly');
export const AssetMixModel: Model<any> = createModel<AssetSlice>('asset_mix');
export const AccountModel: Model<any> = createModel<Account>('accounts');
export const PaymentModel = createModel('payments');
export const WebhookEventModel = createModel('webhook_events');
export const DevUserModel = createModel('dev_users');
export const ConsumptionModel = createModel('consumption');
export const UploadModel = createModel('uploads');
export const BudgetModel = createModel('budgets');
export const ContractModel = createModel('contracts');
export const AlertAckModel = createModel('alert_acks');

export type SiteDoc = Site & Record<string, unknown>;
export type InvoiceDoc = Invoice & Record<string, unknown>;
export type ActionDoc = OptimisationAction & Record<string, unknown>;
export type MonthlyDoc = MonthlyPoint & Record<string, unknown>;
export type AssetMixDoc = AssetSlice & Record<string, unknown>;
export type AccountDoc = Account & Record<string, unknown>;
