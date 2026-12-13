/**
 * Insights — the derived layer behind Carbon, Budgets, Contracts, Alerts and
 * Reports.
 *
 * Every function here is PURE: it takes a snapshot of the workspace and returns
 * numbers. No database, no clock (the caller passes `now`), no network. That
 * keeps the arithmetic verifiable offline (`npm run verify:insights`) and means
 * the routes are thin adapters around it.
 *
 * Honesty rules, the same as the bill engine:
 *  - every kWh figure says where it came from (`metered` / `bill` / `estimate`);
 *  - every forecast says it is a run-rate projection, not a promise;
 *  - nothing is invented when an input is missing — the field is null instead.
 */
import type { Invoice, MonthlyPoint, OptimisationAction, Site } from '../types.js';

// ── Emission factors ──────────────────────────────────────────────────────────
/**
 * UK Government GHG conversion factors for company reporting (DESNZ, 2024),
 * electricity, kgCO2e per kWh. Location-based Scope 2 uses the generation
 * factor; transmission & distribution losses are Scope 3 (category 3).
 */
export const EMISSION_FACTORS = {
  source: 'DESNZ UK GHG conversion factors 2024 (location-based)',
  electricityGenerationKgPerKwh: 0.20705,
  electricityTdLossesKgPerKwh: 0.0183,
} as const;

/** Fallback blended unit cost when a site has no bill or meter data (£/kWh). */
export const DEFAULT_BLENDED_GBP_PER_KWH = 0.26;

export type KwhSource = 'metered' | 'bill' | 'estimate';

export interface SiteCarbon {
  siteId: string;
  siteName: string;
  city: string;
  annualKwh: number;
  source: KwhSource;
  scope2Tonnes: number;
  scope3TdTonnes: number;
  totalTonnes: number;
  /** kgCO2e per £ of energy spend — a size-neutral intensity. */
  kgPerGbp: number;
  sharePct: number;
}

export interface CarbonSummary {
  factors: typeof EMISSION_FACTORS;
  totals: {
    annualKwh: number;
    scope2Tonnes: number;
    scope3TdTonnes: number;
    totalTonnes: number;
    /** Tonnes avoided per year by approved + automated actions (estimate). */
    avoidedTonnes: number;
    /** Share of kWh backed by meter data or a bill rather than an estimate. */
    measuredSharePct: number;
  };
  sites: SiteCarbon[];
  /** Equivalents make a tonne figure tangible for a non-specialist. */
  equivalents: { treesForAYear: number; carKm: number; homesForAYear: number };
}

const round = (value: number, dp = 0): number => {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
};

/**
 * Annual kWh per site, with provenance.
 *
 * Priority: half-hourly meter data (annualised from the days held) → the latest
 * invoice × 12 → annual spend ÷ the portfolio's blended £/kWh.
 */
export function siteAnnualKwh(
  site: Site,
  invoices: Invoice[],
  metered: Map<string, { kwh: number; days: number }>,
  blendedGbpPerKwh: number,
): { kwh: number; source: KwhSource } {
  const m = metered.get(site.id);
  if (m && m.days >= 7 && m.kwh > 0) {
    return { kwh: round((m.kwh / m.days) * 365), source: 'metered' };
  }
  const bills = invoices.filter((i) => i.siteId === site.id && i.consumptionKwh > 0);
  if (bills.length > 0) {
    const avg = bills.reduce((s, i) => s + i.consumptionKwh, 0) / bills.length;
    return { kwh: round(avg * 12), source: 'bill' };
  }
  const rate = blendedGbpPerKwh > 0 ? blendedGbpPerKwh : DEFAULT_BLENDED_GBP_PER_KWH;
  return { kwh: round((site.annualSpend || 0) / rate), source: 'estimate' };
}

/** Portfolio £/kWh from the asset mix when present (spend ÷ kWh). */
export function blendedRate(assetMix: Array<{ kwh: number; spend: number }>): number {
  const kwh = assetMix.reduce((s, a) => s + (a.kwh || 0), 0);
  const spend = assetMix.reduce((s, a) => s + (a.spend || 0), 0);
  return kwh > 0 && spend > 0 ? spend / kwh : DEFAULT_BLENDED_GBP_PER_KWH;
}

export function carbonSummary(input: {
  sites: Site[];
  invoices: Invoice[];
  actions: OptimisationAction[];
  assetMix: Array<{ kwh: number; spend: number }>;
  metered?: Map<string, { kwh: number; days: number }>;
}): CarbonSummary {
  const rate = blendedRate(input.assetMix);
  const metered = input.metered ?? new Map();
  const f = EMISSION_FACTORS;

  const rows = input.sites.map((site) => {
    const { kwh, source } = siteAnnualKwh(site, input.invoices, metered, rate);
    const scope2 = (kwh * f.electricityGenerationKgPerKwh) / 1000;
    const scope3 = (kwh * f.electricityTdLossesKgPerKwh) / 1000;
    return {
      siteId: site.id,
      siteName: site.name,
      city: site.city,
      annualKwh: kwh,
      source,
      scope2Tonnes: round(scope2, 2),
      scope3TdTonnes: round(scope3, 2),
      totalTonnes: round(scope2 + scope3, 2),
      kgPerGbp: site.annualSpend > 0 ? round(((scope2 + scope3) * 1000) / site.annualSpend, 3) : 0,
      sharePct: 0,
    } satisfies SiteCarbon;
  });

  const totalKwh = rows.reduce((s, r) => s + r.annualKwh, 0);
  const totalTonnes = rows.reduce((s, r) => s + r.totalTonnes, 0);
  for (const r of rows) r.sharePct = totalTonnes > 0 ? round((r.totalTonnes / totalTonnes) * 100, 1) : 0;
  rows.sort((a, b) => b.totalTonnes - a.totalTonnes);

  // Avoided: committed actions' £ saving converted back to kWh at the blended rate.
  const committedGbpPerYear = input.actions
    .filter((a) => a.status === 'Approved' || a.status === 'Automated')
    .reduce((s, a) => s + (a.monthlySaving || 0) * 12, 0);
  const avoidedKwh = rate > 0 ? committedGbpPerYear / rate : 0;
  const avoidedTonnes =
    (avoidedKwh * (f.electricityGenerationKgPerKwh + f.electricityTdLossesKgPerKwh)) / 1000;

  const measuredKwh = rows.filter((r) => r.source !== 'estimate').reduce((s, r) => s + r.annualKwh, 0);

  return {
    factors: EMISSION_FACTORS,
    totals: {
      annualKwh: round(totalKwh),
      scope2Tonnes: round(rows.reduce((s, r) => s + r.scope2Tonnes, 0), 1),
      scope3TdTonnes: round(rows.reduce((s, r) => s + r.scope3TdTonnes, 0), 1),
      totalTonnes: round(totalTonnes, 1),
      avoidedTonnes: round(avoidedTonnes, 1),
      measuredSharePct: totalKwh > 0 ? round((measuredKwh / totalKwh) * 100, 1) : 0,
    },
    sites: rows,
    // Indicative equivalents: ~21 kg CO2 absorbed per mature tree per year;
    // ~0.17 kg CO2e per km for an average UK petrol car; ~2.7 t per UK home.
    equivalents: {
      treesForAYear: Math.round((totalTonnes * 1000) / 21),
      carKm: Math.round((totalTonnes * 1000) / 0.17),
      homesForAYear: round(totalTonnes / 2.7, 1),
    },
  };
}

// ── Budgets & forecast ───────────────────────────────────────────────────────

export interface BudgetInput {
  scope: string;
  year: string;
  annualGbp: number;
  alertThresholdPct: number;
}

export type BudgetStatus = 'on-track' | 'at-risk' | 'over' | 'no-budget';

export interface BudgetLine {
  scope: string;
  label: string;
  budgetGbp: number | null;
  forecastGbp: number;
  /** forecast − budget; positive is an overrun. */
  varianceGbp: number | null;
  variancePct: number | null;
  status: BudgetStatus;
  alertThresholdPct: number;
}

export interface BudgetSummary {
  year: string;
  method: string;
  portfolio: BudgetLine;
  sites: BudgetLine[];
  /** Run-rate projection for the next 6 months from the monthly history. */
  projection: Array<{ month: string; actual: number | null; forecast: number | null }>;
}

export function budgetStatus(forecast: number, budget: number | null, thresholdPct: number): BudgetStatus {
  if (budget === null || budget <= 0) return 'no-budget';
  if (forecast <= budget) return 'on-track';
  return ((forecast - budget) / budget) * 100 > thresholdPct ? 'over' : 'at-risk';
}

function line(
  scope: string,
  label: string,
  forecast: number,
  budget: BudgetInput | undefined,
): BudgetLine {
  const budgetGbp = budget ? budget.annualGbp : null;
  const threshold = budget?.alertThresholdPct ?? 5;
  const variance = budgetGbp !== null ? forecast - budgetGbp : null;
  return {
    scope,
    label,
    budgetGbp,
    forecastGbp: round(forecast),
    varianceGbp: variance !== null ? round(variance) : null,
    variancePct: variance !== null && budgetGbp ? round((variance / budgetGbp) * 100, 1) : null,
    status: budgetStatus(forecast, budgetGbp, threshold),
    alertThresholdPct: threshold,
  };
}

/** Next month label after `month` (three-letter English). */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nextMonth = (m: string): string => {
  const i = MONTHS.indexOf(m);
  return i < 0 ? m : MONTHS[(i + 1) % 12];
};

export function budgetSummary(input: {
  year: string;
  sites: Site[];
  monthly: MonthlyPoint[];
  budgets: BudgetInput[];
}): BudgetSummary {
  const byScope = new Map(input.budgets.filter((b) => b.year === input.year).map((b) => [b.scope, b]));

  // Run-rate: the mean of the last three months, ×12. Seasonal businesses will
  // drift from this — the UI says so.
  const recent = input.monthly.slice(-3);
  const runRate = recent.length > 0 ? recent.reduce((s, m) => s + m.actual, 0) / recent.length : 0;
  const portfolioFromSites = input.sites.reduce((s, x) => s + (x.monthActual || 0) * 12, 0);
  const portfolioForecast = runRate > 0 ? runRate * 12 : portfolioFromSites;

  const sites = input.sites.map((s) =>
    line(s.id, s.city ? `${s.name} · ${s.city}` : s.name, (s.monthActual || 0) * 12, byScope.get(s.id)),
  );

  // Projection: history, then six months of a gently seasonal run-rate using
  // the same calendar month's ratio to the annual mean from the history.
  const mean = input.monthly.length ? input.monthly.reduce((s, m) => s + m.actual, 0) / input.monthly.length : 0;
  const projection: BudgetSummary['projection'] = input.monthly.map((m) => ({
    month: m.month,
    actual: m.actual,
    forecast: null,
  }));
  let cursor = input.monthly.at(-1)?.month ?? 'Mar';
  if (projection.length) projection[projection.length - 1].forecast = projection[projection.length - 1].actual;
  for (let k = 0; k < 6; k += 1) {
    cursor = nextMonth(cursor);
    const sameMonth = input.monthly.find((m) => m.month === cursor);
    const seasonal = sameMonth && mean > 0 ? sameMonth.actual / mean : 1;
    projection.push({ month: cursor, actual: null, forecast: round(runRate * seasonal) });
  }

  return {
    year: input.year,
    method: 'Run-rate: mean of the last three months × 12, seasonally shaped by your own history.',
    portfolio: line('portfolio', 'Whole portfolio', portfolioForecast, byScope.get('portfolio')),
    sites,
    projection,
  };
}

// ── Contracts & renewals ─────────────────────────────────────────────────────

export interface ContractInput {
  id: string;
  siteId: string;
  supplier: string;
  fuel: string;
  tariffType: string;
  startDate: string;
  endDate: string;
  unitRateP?: number | null;
  standingChargeP?: number | null;
  noticeDays: number;
  annualKwh?: number | null;
  reference?: string | null;
  notes?: string | null;
}

export type RenewalStage = 'out-of-contract' | 'act-now' | 'renewal-window' | 'secure';

export interface ContractView extends ContractInput {
  siteName: string;
  daysToEnd: number;
  noticeDeadline: string;
  daysToNotice: number;
  stage: RenewalStage;
  /** Annual cost at the contracted rates, when both rate and kWh are known. */
  annualCostGbp: number | null;
  /** £/yr above (+) or below (−) the reference unit rate. */
  vsReferenceGbp: number | null;
  referenceUnitRateP: number | null;
  progressPct: number;
}

const DAY = 86_400_000;
const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

export function renewalStage(c: ContractInput, now: Date): RenewalStage {
  const end = new Date(c.endDate).getTime();
  const notice = end - c.noticeDays * DAY;
  if (c.tariffType === 'deemed' || end < now.getTime()) return 'out-of-contract';
  // Within 30 days of the notice deadline (or past it) — the cheapest moment to act.
  if (notice - now.getTime() <= 30 * DAY) return 'act-now';
  if (end - now.getTime() <= 180 * DAY) return 'renewal-window';
  return 'secure';
}

export function contractView(
  c: ContractInput,
  now: Date,
  siteName: string,
  referenceUnitRateP: number | null,
): ContractView {
  const start = new Date(c.startDate).getTime();
  const end = new Date(c.endDate).getTime();
  const notice = new Date(end - c.noticeDays * DAY);
  const kwh = c.annualKwh ?? null;
  const rate = c.unitRateP ?? null;
  const sc = c.standingChargeP ?? null;
  const annualCost = kwh !== null && rate !== null ? (kwh * rate) / 100 + ((sc ?? 0) * 365) / 100 : null;
  const vsRef =
    kwh !== null && rate !== null && referenceUnitRateP !== null
      ? ((rate - referenceUnitRateP) * kwh) / 100
      : null;
  const span = end - start;
  return {
    ...c,
    siteName,
    daysToEnd: Math.round((end - now.getTime()) / DAY),
    noticeDeadline: isoDay(notice),
    daysToNotice: Math.round((notice.getTime() - now.getTime()) / DAY),
    stage: renewalStage(c, now),
    annualCostGbp: annualCost !== null ? round(annualCost) : null,
    vsReferenceGbp: vsRef !== null ? round(vsRef) : null,
    referenceUnitRateP,
    progressPct: span > 0 ? round(Math.min(100, Math.max(0, ((now.getTime() - start) / span) * 100)), 1) : 0,
  };
}

// ── Alerts ───────────────────────────────────────────────────────────────────

export type AlertSeverity = 'high' | 'medium' | 'low';
export type AlertKind = 'invoice' | 'site' | 'contract' | 'budget' | 'action' | 'data';

export interface Alert {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  title: string;
  detail: string;
  href: string;
  impactGbp: number | null;
  acknowledged: boolean;
}

const SEVERITY_RANK: Record<AlertSeverity, number> = { high: 0, medium: 1, low: 2 };

export function deriveAlerts(input: {
  sites: Site[];
  invoices: Invoice[];
  actions: OptimisationAction[];
  contracts: ContractView[];
  budgets: BudgetSummary | null;
  acked: Set<string>;
}): Alert[] {
  const out: Alert[] = [];
  const siteName = (id: string) => input.sites.find((s) => s.id === id)?.name ?? id;

  for (const inv of input.invoices) {
    if (inv.status !== 'Flagged') continue;
    const impact = inv.issues.reduce((s, i) => s + Math.abs(i.impact || 0), 0);
    out.push({
      id: `invoice:${inv.id}`,
      kind: 'invoice',
      severity: impact >= 500 ? 'high' : 'medium',
      title: `${inv.id} flagged — ${inv.issues.length} issue${inv.issues.length === 1 ? '' : 's'}`,
      detail: `${siteName(inv.siteId)} · ${inv.supplier} · ${inv.period}. ${inv.issues[0]?.detail ?? ''}`.trim(),
      href: '/bills',
      impactGbp: round(impact),
      acknowledged: false,
    });
  }

  for (const s of input.sites) {
    if (s.status !== 'Anomaly') continue;
    out.push({
      id: `site:${s.id}:anomaly`,
      kind: 'site',
      severity: 'high',
      title: `Anomaly at ${s.name}${s.city ? `, ${s.city}` : ''}`,
      detail: `Spend is £${Math.round(s.monthActual).toLocaleString('en-GB')} this month against an expected £${Math.round(s.monthExpected).toLocaleString('en-GB')}. Check the load profile.`,
      href: '/sites',
      impactGbp: s.monthActual > s.monthExpected ? round(s.monthActual - s.monthExpected) : null,
      acknowledged: false,
    });
  }

  for (const c of input.contracts) {
    if (c.stage === 'out-of-contract') {
      out.push({
        id: `contract:${c.id}:ooc`,
        kind: 'contract',
        severity: 'high',
        title: `${c.siteName} is out of contract`,
        detail: `${c.supplier} ${c.fuel.toLowerCase()} — out-of-contract (deemed) rates are typically far above a negotiated fix. Get quotes now.`,
        href: '/contracts',
        impactGbp: c.vsReferenceGbp !== null && c.vsReferenceGbp > 0 ? c.vsReferenceGbp : null,
        acknowledged: false,
      });
    } else if (c.stage === 'act-now') {
      out.push({
        id: `contract:${c.id}:notice`,
        kind: 'contract',
        severity: c.daysToNotice < 0 ? 'high' : 'medium',
        title:
          c.daysToNotice < 0
            ? `Notice deadline passed for ${c.siteName}`
            : `Renewal notice due in ${c.daysToNotice} days — ${c.siteName}`,
        detail: `${c.supplier} contract ends ${c.endDate}; ${c.noticeDays} days' notice required (by ${c.noticeDeadline}).`,
        href: '/contracts',
        impactGbp: null,
        acknowledged: false,
      });
    }
  }

  if (input.budgets) {
    for (const l of [input.budgets.portfolio, ...input.budgets.sites]) {
      if (l.status !== 'over' && l.status !== 'at-risk') continue;
      out.push({
        id: `budget:${l.scope}:${input.budgets.year}`,
        kind: 'budget',
        severity: l.status === 'over' ? 'high' : 'low',
        title: `${l.label} forecast ${l.status === 'over' ? 'over' : 'near'} budget`,
        detail: `Forecast £${l.forecastGbp.toLocaleString('en-GB')} vs budget £${(l.budgetGbp ?? 0).toLocaleString('en-GB')} (${(l.variancePct ?? 0) > 0 ? '+' : ''}${l.variancePct}%).`,
        href: '/budgets',
        impactGbp: l.varianceGbp,
        acknowledged: false,
      });
    }
  }

  const pending = input.actions.filter((a) => a.status === 'Recommended');
  if (pending.length > 0) {
    const monthly = pending.reduce((s, a) => s + (a.monthlySaving || 0), 0);
    out.push({
      id: `action:pending:${pending.map((a) => a.id).sort().join(',')}`,
      kind: 'action',
      severity: 'low',
      title: `${pending.length} saving action${pending.length === 1 ? '' : 's'} awaiting approval`,
      detail: `Worth £${Math.round(monthly).toLocaleString('en-GB')}/month once approved.`,
      href: '/optimiser',
      impactGbp: round(monthly),
      acknowledged: false,
    });
  }

  const noData = input.sites.filter((s) => !s.dataQuality || s.dataQuality.consumption === 'none');
  if (noData.length > 0) {
    out.push({
      id: `data:none:${noData.map((s) => s.id).sort().join(',')}`,
      kind: 'data',
      severity: 'low',
      title: `${noData.length} site${noData.length === 1 ? ' has' : 's have'} no consumption data`,
      detail: `Import half-hourly data or a bill for ${noData.slice(0, 3).map((s) => s.name).join(', ')}${noData.length > 3 ? '…' : ''} so figures are measured, not estimated.`,
      href: '/data',
      impactGbp: null,
      acknowledged: false,
    });
  }

  for (const a of out) a.acknowledged = input.acked.has(a.id);
  return out.sort(
    (a, b) =>
      Number(a.acknowledged) - Number(b.acknowledged) ||
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      (b.impactGbp ?? 0) - (a.impactGbp ?? 0),
  );
}

// ── Reports ──────────────────────────────────────────────────────────────────

export interface ReportSummary {
  generatedAt: string;
  company: string;
  period: string;
  headline: {
    monthSpendGbp: number;
    monthExpectedGbp: number;
    monthSavedGbp: number;
    annualSpendGbp: number;
    twelveMonthSavedGbp: number;
    recoverableGbp: number;
    recoveredGbp: number;
    committedMonthlySavingGbp: number;
    pipelineMonthlySavingGbp: number;
    totalTonnes: number;
    avoidedTonnes: number;
  };
  sites: Array<{
    id: string;
    name: string;
    city: string;
    status: string;
    monthActual: number;
    monthExpected: number;
    savedGbp: number;
    flaggedInvoices: number;
  }>;
  topIssues: Array<{ invoiceId: string; site: string; type: string; detail: string; impactGbp: number }>;
  actions: Array<{ id: string; title: string; site: string; status: string; monthlySaving: number }>;
}

export function reportSummary(input: {
  company: string;
  now: Date;
  sites: Site[];
  invoices: Invoice[];
  actions: OptimisationAction[];
  monthly: MonthlyPoint[];
  carbon: CarbonSummary;
}): ReportSummary {
  const siteName = (id: string) => input.sites.find((s) => s.id === id)?.name ?? id;
  const monthSpend = input.sites.reduce((s, x) => s + (x.monthActual || 0), 0);
  const monthExpected = input.sites.reduce((s, x) => s + (x.monthExpected || 0), 0);
  const issueSum = (status: Invoice['status']) =>
    input.invoices
      .filter((i) => i.status === status)
      .reduce((s, i) => s + i.issues.reduce((t, x) => t + Math.abs(x.impact || 0), 0), 0);

  const topIssues = input.invoices
    .filter((i) => i.status === 'Flagged')
    .flatMap((i) =>
      i.issues.map((x) => ({
        invoiceId: i.id,
        site: siteName(i.siteId),
        type: x.type,
        detail: x.detail,
        impactGbp: round(Math.abs(x.impact || 0)),
      })),
    )
    .sort((a, b) => b.impactGbp - a.impactGbp)
    .slice(0, 8);

  return {
    generatedAt: input.now.toISOString(),
    company: input.company || 'Your business',
    period: input.monthly.at(-1)?.month ?? input.now.toLocaleString('en-GB', { month: 'short' }),
    headline: {
      monthSpendGbp: round(monthSpend),
      monthExpectedGbp: round(monthExpected),
      monthSavedGbp: round(Math.max(0, monthExpected - monthSpend)),
      annualSpendGbp: round(input.sites.reduce((s, x) => s + (x.annualSpend || 0), 0)),
      twelveMonthSavedGbp: round(input.monthly.reduce((s, m) => s + Math.max(0, m.expected - m.actual), 0)),
      recoverableGbp: round(issueSum('Flagged')),
      recoveredGbp: round(issueSum('Recovered')),
      committedMonthlySavingGbp: round(
        input.actions
          .filter((a) => a.status === 'Approved' || a.status === 'Automated')
          .reduce((s, a) => s + a.monthlySaving, 0),
      ),
      pipelineMonthlySavingGbp: round(
        input.actions.filter((a) => a.status === 'Recommended').reduce((s, a) => s + a.monthlySaving, 0),
      ),
      totalTonnes: input.carbon.totals.totalTonnes,
      avoidedTonnes: input.carbon.totals.avoidedTonnes,
    },
    sites: input.sites.map((s) => ({
      id: s.id,
      name: s.name,
      city: s.city,
      status: s.status,
      monthActual: s.monthActual,
      monthExpected: s.monthExpected,
      savedGbp: round(Math.max(0, s.monthExpected - s.monthActual)),
      flaggedInvoices: input.invoices.filter((i) => i.siteId === s.id && i.status === 'Flagged').length,
    })),
    topIssues,
    actions: input.actions.map((a) => ({
      id: a.id,
      title: a.title,
      site: a.siteId ? siteName(a.siteId) : 'Portfolio',
      status: a.status,
      monthlySaving: a.monthlySaving,
    })),
  };
}

// ── CSV ──────────────────────────────────────────────────────────────────────

/** RFC 4180 CSV with formula-injection guarding for spreadsheet safety. */
export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const cell = (v: string | number | null | undefined): string => {
    if (v === null || v === undefined) return '';
    let s = String(v);
    // A leading = + - @ makes Excel evaluate the cell; prefix text cells with '.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
