/**
 * The database side of Insights: load one owner's snapshot, hand it to the pure
 * functions in `insights.ts`, and seed the demo's contracts/budgets once.
 */
import {
  AccountModel,
  ActionModel,
  AlertAckModel,
  AssetMixModel,
  BudgetModel,
  ConsumptionModel,
  ContractModel,
  InvoiceModel,
  MonthlyModel,
  SiteModel,
} from '../models/index.js';
import { demoBudgets, demoContracts } from '../seed/data.js';
import { getRegion, regionForPostcode } from '../lib/priceCap.js';
import type { Invoice, MonthlyPoint, OptimisationAction, Site } from '../types.js';
import { isDemoOwner } from './subscription.js';
import {
  budgetSummary,
  carbonSummary,
  contractView,
  deriveAlerts,
  type BudgetInput,
  type ContractInput,
  type ContractView,
} from './insights.js';

/** Financial year label used for budgets — the calendar year of `now`. */
export const budgetYear = (now: Date = new Date()): string => String(now.getUTCFullYear());

const clean = <T>(doc: unknown): T => {
  const { _id, ownerId, ...rest } = doc as Record<string, unknown>;
  void _id;
  void ownerId;
  return rest as T;
};

/** Write the demo's sample contracts and budgets exactly once per account. */
export async function ensureDemoInsights(ownerId: string, now: Date = new Date()): Promise<void> {
  if (!isDemoOwner(ownerId)) return;
  const account = await AccountModel.findOne({ ownerId }).lean().exec();
  if (!account || account.insightsSeeded) return;
  const sites = await SiteModel.find({ ownerId }).select({ id: 1 }).lean().exec();
  const ids = new Set(sites.map((s) => s.id));
  const contracts = demoContracts(now).filter((c) => ids.has(c.siteId));
  const budgets = demoBudgets(budgetYear(now)).filter((b) => b.scope === 'portfolio' || ids.has(b.scope));
  await Promise.all([
    contracts.length ? ContractModel.insertMany(contracts.map((c) => ({ ...c, ownerId })), { ordered: false }).catch(() => undefined) : null,
    budgets.length ? BudgetModel.insertMany(budgets.map((b) => ({ ...b, ownerId })), { ordered: false }).catch(() => undefined) : null,
  ]);
  await AccountModel.updateOne({ ownerId }, { $set: { insightsSeeded: true } }).exec();
}

export interface Snapshot {
  company: string;
  accountRegion: string | null;
  sites: Site[];
  invoices: Invoice[];
  actions: OptimisationAction[];
  monthly: MonthlyPoint[];
  assetMix: Array<{ asset: string; kwh: number; spend: number }>;
  budgets: BudgetInput[];
  contracts: ContractInput[];
  metered: Map<string, { kwh: number; days: number }>;
  acked: Set<string>;
}

const MONTH_ORDER = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];

export async function loadSnapshot(ownerId: string): Promise<Snapshot> {
  await ensureDemoInsights(ownerId);
  const [account, sites, invoices, actions, monthly, assetMix, budgets, contracts, acks, meteredAgg] =
    await Promise.all([
      AccountModel.findOne({ ownerId }).lean().exec(),
      SiteModel.find({ ownerId }).sort({ id: 1 }).lean().exec(),
      InvoiceModel.find({ ownerId }).lean().exec(),
      ActionModel.find({ ownerId }).sort({ id: 1 }).lean().exec(),
      MonthlyModel.find({ ownerId }).lean().exec(),
      AssetMixModel.find({ ownerId }).lean().exec(),
      BudgetModel.find({ ownerId }).lean().exec(),
      ContractModel.find({ ownerId }).sort({ endDate: 1 }).lean().exec(),
      AlertAckModel.find({ ownerId }).lean().exec(),
      ConsumptionModel.aggregate<{ _id: string; kwh: number; first: Date; last: Date }>([
        { $match: { ownerId } },
        { $group: { _id: '$siteId', kwh: { $sum: '$kwh' }, first: { $min: '$from' }, last: { $max: '$from' } } },
      ]).exec(),
    ]);

  const metered = new Map<string, { kwh: number; days: number }>();
  for (const row of meteredAgg) {
    const days = Math.max(1, (new Date(row.last).getTime() - new Date(row.first).getTime()) / 86_400_000 + 1 / 48);
    metered.set(row._id, { kwh: row.kwh, days });
  }

  const sortedMonthly = (monthly.map(clean) as MonthlyPoint[]).sort(
    (a, b) => MONTH_ORDER.indexOf(a.month) - MONTH_ORDER.indexOf(b.month),
  );

  return {
    company: account?.name ?? '',
    accountRegion: account?.region ?? null,
    sites: sites.map(clean) as Site[],
    invoices: invoices.map(clean) as Invoice[],
    actions: actions.map(clean) as OptimisationAction[],
    monthly: sortedMonthly,
    assetMix: assetMix.map(clean) as Snapshot['assetMix'],
    budgets: budgets.map(clean) as BudgetInput[],
    contracts: contracts.map(clean) as ContractInput[],
    metered,
    acked: new Set(acks.map((a) => a.alertId)),
  };
}

/** Reference unit rate (p/kWh) for a site: its postcode's cap region, else the account's. */
export function referenceRateFor(site: Site | undefined, accountRegion: string | null): number | null {
  const region =
    (site?.postcode ? regionForPostcode(site.postcode) : undefined) ??
    (accountRegion ? getRegion(accountRegion) : undefined);
  return region ? region.unitRateP : null;
}

export function contractViews(snap: Snapshot, now: Date = new Date()): ContractView[] {
  return snap.contracts.map((c) => {
    const site = snap.sites.find((s) => s.id === c.siteId);
    return contractView(c, now, site?.name ?? c.siteId, referenceRateFor(site, snap.accountRegion));
  });
}

export function carbonFor(snap: Snapshot) {
  return carbonSummary({
    sites: snap.sites,
    invoices: snap.invoices,
    actions: snap.actions,
    assetMix: snap.assetMix,
    metered: snap.metered,
  });
}

export function budgetsFor(snap: Snapshot, now: Date = new Date()) {
  return budgetSummary({ year: budgetYear(now), sites: snap.sites, monthly: snap.monthly, budgets: snap.budgets });
}

export function alertsFor(snap: Snapshot, now: Date = new Date()) {
  return deriveAlerts({
    sites: snap.sites,
    invoices: snap.invoices,
    actions: snap.actions,
    contracts: contractViews(snap, now),
    budgets: budgetsFor(snap, now),
    acked: snap.acked,
  });
}
