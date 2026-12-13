/**
 * Carbon, Budgets, Contracts, Alerts and Reports.
 *
 * Thin adapters: load the owner's snapshot, call the pure functions in
 * `services/insights.ts`, return JSON (or CSV). Every router here is mounted
 * behind `requireUser` + `requireActiveSubscription` in `routes/index.ts`.
 */
import { Router, type Response } from 'express';
import { z } from 'zod';
import type { AuthedRequest } from '../auth.js';
import { AlertAckModel, BudgetModel, ContractModel, SiteModel } from '../models/index.js';
import { reportSummary, toCsv } from '../services/insights.js';
import {
  alertsFor,
  budgetYear,
  budgetsFor,
  carbonFor,
  contractViews,
  loadSnapshot,
  referenceRateFor,
} from '../services/insightsData.js';
import { contractView, type ContractInput } from '../services/insights.js';

type Handler = (req: AuthedRequest, res: Response) => Promise<void>;
const wrap =
  (fn: Handler) =>
  (req: AuthedRequest, res: Response, next: (err?: unknown) => void): void => {
    fn(req, res).catch(next);
  };

const badRequest = (res: Response, error: z.ZodError) =>
  res.status(400).json({ error: error.issues[0]?.message ?? 'Invalid request.' });

// ── Carbon ───────────────────────────────────────────────────────────────────
export const carbonRouter = Router();

carbonRouter.get(
  '/',
  wrap(async (req, res) => {
    const snap = await loadSnapshot(req.ownerId!);
    res.json({ carbon: carbonFor(snap) });
  }),
);

// ── Budgets ──────────────────────────────────────────────────────────────────
export const budgetsRouter = Router();

budgetsRouter.get(
  '/',
  wrap(async (req, res) => {
    const snap = await loadSnapshot(req.ownerId!);
    res.json({ budgets: budgetsFor(snap) });
  }),
);

const budgetSchema = z.object({
  annualGbp: z.number().positive('Enter a budget above zero.').max(1e10),
  alertThresholdPct: z.number().min(0).max(100).default(5),
  year: z.string().regex(/^\d{4}$/).optional(),
});

budgetsRouter.put(
  '/:scope',
  wrap(async (req, res) => {
    const parsed = budgetSchema.safeParse(req.body);
    if (!parsed.success) return void badRequest(res, parsed.error);
    const scope = req.params.scope;
    if (scope !== 'portfolio' && !(await SiteModel.exists({ ownerId: req.ownerId, id: scope }))) {
      res.status(404).json({ error: 'Site not found.' });
      return;
    }
    const year = parsed.data.year ?? budgetYear();
    await BudgetModel.updateOne(
      { ownerId: req.ownerId, scope, year },
      {
        $set: {
          annualGbp: parsed.data.annualGbp,
          alertThresholdPct: parsed.data.alertThresholdPct,
          updatedAt: new Date().toISOString(),
        },
      },
      { upsert: true },
    ).exec();
    const snap = await loadSnapshot(req.ownerId!);
    res.json({ budgets: budgetsFor(snap) });
  }),
);

budgetsRouter.delete(
  '/:scope',
  wrap(async (req, res) => {
    const year = typeof req.query.year === 'string' ? req.query.year : budgetYear();
    await BudgetModel.deleteOne({ ownerId: req.ownerId, scope: req.params.scope, year }).exec();
    const snap = await loadSnapshot(req.ownerId!);
    res.json({ budgets: budgetsFor(snap) });
  }),
);

// ── Contracts ────────────────────────────────────────────────────────────────
export const contractsRouter = Router();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.');
const contractSchema = z
  .object({
    siteId: z.string().min(1, 'Choose a site.'),
    supplier: z.string().trim().min(1, 'Supplier is required.').max(80),
    fuel: z.enum(['Electricity', 'Gas']).default('Electricity'),
    tariffType: z.enum(['fixed', 'flexible', 'pass-through', 'deemed']).default('fixed'),
    startDate: isoDate,
    endDate: isoDate,
    unitRateP: z.number().min(0).max(500).nullable().optional(),
    standingChargeP: z.number().min(0).max(10000).nullable().optional(),
    noticeDays: z.number().int().min(0).max(365).default(30),
    annualKwh: z.number().min(0).max(1e9).nullable().optional(),
    reference: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((c) => c.endDate > c.startDate, { message: 'The end date must be after the start date.' });

contractsRouter.get(
  '/',
  wrap(async (req, res) => {
    const snap = await loadSnapshot(req.ownerId!);
    const contracts = contractViews(snap);
    const covered = new Set(contracts.map((c) => c.siteId));
    res.json({
      contracts,
      uncoveredSites: snap.sites.filter((s) => !covered.has(s.id)).map((s) => ({ id: s.id, name: s.name, city: s.city })),
    });
  }),
);

async function nextContractId(ownerId: string): Promise<string> {
  for (let i = 0; i < 8; i += 1) {
    const id = `CT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    if (!(await ContractModel.exists({ ownerId, id }))) return id;
  }
  return `CT-${Date.now().toString(36).toUpperCase()}`;
}

contractsRouter.post(
  '/',
  wrap(async (req, res) => {
    const parsed = contractSchema.safeParse(req.body);
    if (!parsed.success) return void badRequest(res, parsed.error);
    const site = await SiteModel.findOne({ ownerId: req.ownerId, id: parsed.data.siteId }).lean().exec();
    if (!site) {
      res.status(404).json({ error: 'Site not found.' });
      return;
    }
    const id = await nextContractId(req.ownerId!);
    await ContractModel.create({ ...parsed.data, id, ownerId: req.ownerId });
    const snap = await loadSnapshot(req.ownerId!);
    const created = snap.contracts.find((c) => c.id === id) as ContractInput;
    res.status(201).json({
      contract: contractView(
        created,
        new Date(),
        site.name,
        referenceRateFor(snap.sites.find((s) => s.id === site.id), snap.accountRegion),
      ),
    });
  }),
);

contractsRouter.patch(
  '/:id',
  wrap(async (req, res) => {
    const parsed = contractSchema.innerType().partial().safeParse(req.body);
    if (!parsed.success) return void badRequest(res, parsed.error);
    const existing = await ContractModel.findOne({ ownerId: req.ownerId, id: req.params.id }).lean().exec();
    if (!existing) {
      res.status(404).json({ error: 'Contract not found.' });
      return;
    }
    const start = parsed.data.startDate ?? existing.startDate;
    const end = parsed.data.endDate ?? existing.endDate;
    if (end <= start) {
      res.status(400).json({ error: 'The end date must be after the start date.' });
      return;
    }
    await ContractModel.updateOne({ ownerId: req.ownerId, id: req.params.id }, { $set: parsed.data }).exec();
    const snap = await loadSnapshot(req.ownerId!);
    res.json({ contract: contractViews(snap).find((c) => c.id === req.params.id) });
  }),
);

contractsRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const result = await ContractModel.deleteOne({ ownerId: req.ownerId, id: req.params.id }).exec();
    if (result.deletedCount === 0) {
      res.status(404).json({ error: 'Contract not found.' });
      return;
    }
    res.status(204).end();
  }),
);

// ── Alerts ───────────────────────────────────────────────────────────────────
export const alertsRouter = Router();

alertsRouter.get(
  '/',
  wrap(async (req, res) => {
    const snap = await loadSnapshot(req.ownerId!);
    const alerts = alertsFor(snap);
    res.json({ alerts, open: alerts.filter((a) => !a.acknowledged).length });
  }),
);

alertsRouter.post(
  '/ack-all',
  wrap(async (req, res) => {
    const snap = await loadSnapshot(req.ownerId!);
    const open = alertsFor(snap).filter((a) => !a.acknowledged);
    if (open.length) {
      await AlertAckModel.bulkWrite(
        open.map((a) => ({
          updateOne: {
            filter: { ownerId: req.ownerId, alertId: a.id },
            update: { $setOnInsert: { ownerId: req.ownerId, alertId: a.id, ackedAt: new Date().toISOString() } },
            upsert: true,
          },
        })),
      );
    }
    const alerts = alertsFor(await loadSnapshot(req.ownerId!));
    res.json({ alerts, open: alerts.filter((a) => !a.acknowledged).length });
  }),
);

alertsRouter.post(
  '/:id/ack',
  wrap(async (req, res) => {
    await AlertAckModel.updateOne(
      { ownerId: req.ownerId, alertId: req.params.id },
      { $setOnInsert: { ackedAt: new Date().toISOString() } },
      { upsert: true },
    ).exec();
    const alerts = alertsFor(await loadSnapshot(req.ownerId!));
    res.json({ alerts, open: alerts.filter((a) => !a.acknowledged).length });
  }),
);

alertsRouter.delete(
  '/:id/ack',
  wrap(async (req, res) => {
    await AlertAckModel.deleteOne({ ownerId: req.ownerId, alertId: req.params.id }).exec();
    const alerts = alertsFor(await loadSnapshot(req.ownerId!));
    res.json({ alerts, open: alerts.filter((a) => !a.acknowledged).length });
  }),
);

// ── Reports ──────────────────────────────────────────────────────────────────
export const reportsRouter = Router();

reportsRouter.get(
  '/summary',
  wrap(async (req, res) => {
    const snap = await loadSnapshot(req.ownerId!);
    res.json({
      report: reportSummary({
        company: snap.company,
        now: new Date(),
        sites: snap.sites,
        invoices: snap.invoices,
        actions: snap.actions,
        monthly: snap.monthly,
        carbon: carbonFor(snap),
      }),
    });
  }),
);

const EXPORTS = ['invoices', 'sites', 'actions', 'contracts', 'carbon', 'budgets'] as const;
type ExportKind = (typeof EXPORTS)[number];

reportsRouter.get(
  '/export/:kind',
  wrap(async (req, res) => {
    const kind = req.params.kind.replace(/\.csv$/, '') as ExportKind;
    if (!EXPORTS.includes(kind)) {
      res.status(404).json({ error: `Unknown export. Use one of: ${EXPORTS.join(', ')}.` });
      return;
    }
    const snap = await loadSnapshot(req.ownerId!);
    const name = (id: string) => snap.sites.find((s) => s.id === id)?.name ?? id;
    let csv: string;
    switch (kind) {
      case 'invoices':
        csv = toCsv(
          ['id', 'site', 'supplier', 'period', 'kwh', 'unit_rate_p', 'standing_charge_p', 'total_gbp', 'status', 'issues', 'issue_impact_gbp'],
          snap.invoices.map((i) => [
            i.id, name(i.siteId), i.supplier, i.period, i.consumptionKwh, i.unitRateP, i.standingChargeP, i.total, i.status,
            i.issues.map((x) => x.type).join('; '),
            Math.round(i.issues.reduce((s, x) => s + Math.abs(x.impact || 0), 0) * 100) / 100,
          ]),
        );
        break;
      case 'sites':
        csv = toCsv(
          ['id', 'name', 'city', 'postcode', 'type', 'meter', 'status', 'annual_spend_gbp', 'month_actual_gbp', 'month_expected_gbp', 'data'],
          snap.sites.map((s) => [
            s.id, s.name, s.city, s.postcode ?? '', s.type, s.meterType, s.status, s.annualSpend, s.monthActual, s.monthExpected,
            s.dataQuality?.consumption ?? 'none',
          ]),
        );
        break;
      case 'actions':
        csv = toCsv(
          ['id', 'title', 'site', 'asset', 'from', 'to', 'monthly_saving_gbp', 'confidence', 'status'],
          snap.actions.map((a) => [a.id, a.title, name(a.siteId), a.asset, a.fromSchedule, a.toSchedule, a.monthlySaving, a.confidence, a.status]),
        );
        break;
      case 'contracts':
        csv = toCsv(
          ['id', 'site', 'supplier', 'fuel', 'tariff', 'start', 'end', 'notice_deadline', 'stage', 'unit_rate_p', 'standing_charge_p', 'annual_kwh', 'annual_cost_gbp', 'vs_reference_gbp'],
          contractViews(snap).map((c) => [
            c.id, c.siteName, c.supplier, c.fuel, c.tariffType, c.startDate, c.endDate, c.noticeDeadline, c.stage,
            c.unitRateP ?? '', c.standingChargeP ?? '', c.annualKwh ?? '', c.annualCostGbp ?? '', c.vsReferenceGbp ?? '',
          ]),
        );
        break;
      case 'carbon': {
        const carbon = carbonFor(snap);
        csv = toCsv(
          ['site_id', 'site', 'city', 'annual_kwh', 'kwh_source', 'scope2_tco2e', 'scope3_td_tco2e', 'total_tco2e', 'kg_per_gbp', 'share_pct'],
          carbon.sites.map((r) => [r.siteId, r.siteName, r.city, r.annualKwh, r.source, r.scope2Tonnes, r.scope3TdTonnes, r.totalTonnes, r.kgPerGbp, r.sharePct]),
        );
        break;
      }
      case 'budgets': {
        const b = budgetsFor(snap);
        csv = toCsv(
          ['scope', 'label', 'year', 'budget_gbp', 'forecast_gbp', 'variance_gbp', 'variance_pct', 'status'],
          [b.portfolio, ...b.sites].map((l) => [l.scope, l.label, b.year, l.budgetGbp ?? '', l.forecastGbp, l.varianceGbp ?? '', l.variancePct ?? '', l.status]),
        );
        break;
      }
    }
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="eneros-${kind}-${stamp}.csv"`);
    res.send(csv);
  }),
);
