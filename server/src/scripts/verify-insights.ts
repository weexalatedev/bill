/**
 * Offline checks for the Insights engine (no database, no network).
 *
 *   cd server && npm run verify:insights
 */
import {
  EMISSION_FACTORS,
  budgetStatus,
  budgetSummary,
  carbonSummary,
  contractView,
  deriveAlerts,
  renewalStage,
  toCsv,
} from '../services/insights.js';
import { actions, assetMix, demoBudgets, demoContracts, invoices, monthly, sites } from '../seed/data.js';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

const now = new Date('2026-12-13T12:00:00Z');

// ── Carbon ──
const carbon = carbonSummary({ sites, invoices, actions, assetMix });
const kwh = carbon.totals.annualKwh;
const expected = (kwh * (EMISSION_FACTORS.electricityGenerationKgPerKwh + EMISSION_FACTORS.electricityTdLossesKgPerKwh)) / 1000;
check('carbon total = kWh × (gen + T&D) factors', near(carbon.totals.totalTonnes, expected, 0.6), `${carbon.totals.totalTonnes} t`);
check('carbon site shares sum to ~100%', near(carbon.sites.reduce((s, r) => s + r.sharePct, 0), 100, 0.6));
check('carbon sites sorted descending', carbon.sites.every((r, i, a) => i === 0 || a[i - 1].totalTonnes >= r.totalTonnes));
check('bill-backed sites use invoice kWh × 12', carbon.sites.some((r) => r.source === 'bill'));
const metered = carbonSummary({ sites, invoices, actions, assetMix, metered: new Map([['s1', { kwh: 7000, days: 7 }]]) });
check('metered data wins over a bill', metered.sites.find((r) => r.siteId === 's1')?.annualKwh === 365000);
check('avoided tonnes non-negative', carbon.totals.avoidedTonnes >= 0);

// ── Budgets ──
check('budget status: under', budgetStatus(90, 100, 5) === 'on-track');
check('budget status: within threshold', budgetStatus(104, 100, 5) === 'at-risk');
check('budget status: over threshold', budgetStatus(106, 100, 5) === 'over');
check('budget status: none', budgetStatus(106, null, 5) === 'no-budget');
const b = budgetSummary({ year: '2026', sites, monthly, budgets: demoBudgets('2026') });
const runRate = ((92300 + 85600 + 81420) / 3) * 12;
check('portfolio forecast = last-3-month run-rate × 12', near(b.portfolio.forecastGbp, Math.round(runRate), 1), `£${b.portfolio.forecastGbp}`);
check('portfolio at-risk vs £1m budget', b.portfolio.status === 'at-risk');
check('s1 (£8,120×12 vs £92k) is over', b.sites.find((l) => l.scope === 's1')?.status === 'over');
check('s6 (£14,060×12 vs £175k) is on track', b.sites.find((l) => l.scope === 's6')?.status === 'on-track');
check('projection adds six forecast months', b.projection.length === monthly.length + 6);

// ── Contracts ──
const contracts = demoContracts(now);
const stages = contracts.map((c) => renewalStage(c, now));
check('deemed contract is out of contract', stages[3] === 'out-of-contract');
check('ends in 52 days w/ 30 notice → act now', stages[0] === 'act-now');
check('ends in 140 days w/ 90 notice (50 to notice) → renewal window', stages[5] === 'renewal-window');
check('ends in 330 days → secure', stages[1] === 'secure');
check('ends in 110 days w/ 30 notice → renewal window', stages[7] === 'renewal-window');
const v = contractView(contracts[0], now, 'Harbour House', 24.0);
check('annual cost = kWh × rate + standing × 365', near(v.annualCostGbp!, Math.round((494000 * 24.6) / 100 + (74.5 * 365) / 100), 1));
check('vs reference = (rate − ref) × kWh', near(v.vsReferenceGbp!, Math.round((0.6 * 494000) / 100), 1));
check('notice deadline = end − notice days', v.daysToNotice === 22);

// ── Alerts ──
const views = contracts.map((c) => contractView(c, now, c.siteId, null));
const alerts = deriveAlerts({ sites, invoices, actions, contracts: views, budgets: b, acked: new Set() });
check('alerts include flagged invoices', alerts.some((a) => a.kind === 'invoice'));
check('alerts include out-of-contract', alerts.some((a) => a.id.endsWith(':ooc')));
check('alerts include budget overrun', alerts.some((a) => a.kind === 'budget'));
check('alerts sorted high first', alerts[0].severity === 'high');
const acked = deriveAlerts({ sites, invoices, actions, contracts: views, budgets: b, acked: new Set([alerts[0].id]) });
check('acknowledged alerts sink to the bottom', acked.at(-1)?.id === alerts[0].id && acked.at(-1)?.acknowledged === true);
check('alert ids are stable', alerts.map((a) => a.id).join() === deriveAlerts({ sites, invoices, actions, contracts: views, budgets: b, acked: new Set() }).map((a) => a.id).join());

// ── CSV ──
const csv = toCsv(['a', 'b'], [['x,y', '=SUM(A1)'], ['he said "hi"', 3]]);
check('CSV quotes commas', csv.includes('"x,y"'));
check('CSV guards formula injection', csv.includes("'=SUM(A1)"));
check('CSV escapes quotes', csv.includes('"he said ""hi"""'));

console.log(`\n${passed}/${passed + failed} checks passed`);
if (failed > 0) process.exit(1);
