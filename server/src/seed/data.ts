import type {
  Account,
  AssetSlice,
  Invoice,
  MonthlyPoint,
  OptimisationAction,
  Plan,
  Site,
} from '../types.js';

/**
 * Demo dataset for a 12-site multi-site hospitality group — the plan's
 * "ideal initial customer": 10–100 locations with £250k–£5m annual energy spend.
 * Figures are internally consistent: site monthActual sums to £81,420 and
 * monthExpected sums to £91,600, so the dashboard shows £10,180 saved.
 */

export const account: Account = {
  name: 'Harbour Hospitality Group',
  planId: 'growth',
  sites: 12,
  contractStart: 'Apr 2025',
  performanceFeePct: 15,
  flexibilitySharePct: 25,
};

const RAW_SITES: Site[] = [
  {
    id: 's1',
    name: 'Harbour House',
    city: 'Manchester',
    postcode: 'M1 1AE',
    region: 'North West',
    type: 'Restaurant',
    annualSpend: 195000,
    monthActual: 8120,
    monthExpected: 9150,
    meterType: 'Advanced',
    status: 'Watch',
    loads: ['HVAC', 'Refrigeration', 'Hot water', 'Kitchen', 'Lighting'],
    lastSynced: '2 min ago',
  },
  {
    id: 's2',
    name: 'Harbour House',
    city: 'Leeds',
    postcode: 'LS1 1UR',
    region: 'Yorkshire',
    type: 'Restaurant',
    annualSpend: 168000,
    monthActual: 6940,
    monthExpected: 7780,
    meterType: 'Advanced',
    status: 'Optimal',
    loads: ['HVAC', 'Refrigeration', 'Hot water', 'Kitchen'],
    lastSynced: '3 min ago',
  },
  {
    id: 's3',
    name: 'The Dock Café',
    city: 'Liverpool',
    postcode: 'L3 9QQ',
    region: 'Merseyside',
    type: 'Café',
    annualSpend: 76000,
    monthActual: 3180,
    monthExpected: 3540,
    meterType: 'Smart',
    status: 'Optimal',
    loads: ['HVAC', 'Refrigeration', 'Lighting'],
    lastSynced: '5 min ago',
  },
  {
    id: 's4',
    name: 'Northgate Bakery',
    city: 'Birmingham',
    postcode: 'B1 1BB',
    region: 'West Midlands',
    type: 'Bakery',
    annualSpend: 141000,
    monthActual: 5860,
    monthExpected: 6740,
    meterType: 'AMR',
    status: 'Anomaly',
    loads: ['Ovens', 'Refrigeration', 'HVAC', 'Solar'],
    lastSynced: '1 min ago',
  },
  {
    id: 's5',
    name: 'The Old Anchor',
    city: 'Bristol',
    postcode: 'BS1 4DJ',
    region: 'South West',
    type: 'Pub',
    annualSpend: 104000,
    monthActual: 4320,
    monthExpected: 4820,
    meterType: 'Advanced',
    status: 'Optimal',
    loads: ['HVAC', 'Refrigeration', 'Kitchen', 'Cellar cooling'],
    lastSynced: '6 min ago',
  },
  {
    id: 's6',
    name: 'Grand Central Hotel',
    city: 'Manchester',
    postcode: 'M1 1AE',
    region: 'North West',
    type: 'Hotel',
    annualSpend: 402000,
    monthActual: 14060,
    monthExpected: 16300,
    meterType: 'Half-hourly',
    status: 'Watch',
    loads: ['HVAC', 'Hot water', 'EV chargers', 'Solar', 'Battery'],
    lastSynced: '1 min ago',
  },
{
    id: 's7',
    name: 'Harbour Kitchen',
    city: 'Glasgow',
    postcode: 'G1 1XW',
    region: 'Scotland',
    type: 'Restaurant',
    annualSpend: 152000,
    monthActual: 6240,
    monthExpected: 6990,
    meterType: 'Advanced',
    status: 'Optimal',
    loads: ['HVAC', 'Refrigeration', 'Hot water', 'Kitchen'],
    lastSynced: '4 min ago',
  },
  {
    id: 's8',
    name: 'Riverside Eatery',
    city: 'Cardiff',
    postcode: 'CF10 1EP',
    region: 'Wales',
    type: 'Restaurant',
    annualSpend: 119000,
    monthActual: 4910,
    monthExpected: 5480,
    meterType: 'Advanced',
    status: 'Optimal',
    loads: ['HVAC', 'Refrigeration', 'Kitchen', 'Lighting'],
    lastSynced: '7 min ago',
  },
  {
    id: 's9',
    name: 'Copper Pot Bakery',
    city: 'Sheffield',
    postcode: 'S1 1HS',
    region: 'Yorkshire',
    type: 'Bakery',
    annualSpend: 108000,
    monthActual: 4460,
    monthExpected: 4960,
    meterType: 'AMR',
    status: 'Optimal',
    loads: ['Ovens', 'Refrigeration', 'HVAC'],
    lastSynced: '3 min ago',
  },
  {
    id: 's10',
    name: 'Harbour Deli',
    city: 'Brighton',
    postcode: 'BN1 1FP',
    region: 'South East',
    type: 'Café',
    annualSpend: 69000,
    monthActual: 2860,
    monthExpected: 3170,
    meterType: 'Smart',
    status: 'Optimal',
    loads: ['HVAC', 'Refrigeration', 'Lighting'],
    lastSynced: '8 min ago',
  },
  {
    id: 's11',
    name: 'Northgate Foods',
    city: 'Newcastle',
    postcode: 'NE1 6AE',
    region: 'North East',
    type: 'Food Production',
    annualSpend: 512000,
    monthActual: 18320,
    monthExpected: 20280,
    meterType: 'Half-hourly',
    status: 'Anomaly',
    loads: ['Refrigeration', 'Hot water', 'Industrial equipment', 'HVAC'],
    lastSynced: 'just now',
  },
  {
    id: 's12',
    name: 'Marina Convenience',
    city: 'Portsmouth',
    postcode: 'PO1 1DS',
    region: 'South Coast',
    type: 'Retail',
    annualSpend: 52000,
    monthActual: 2150,
    monthExpected: 2390,
    meterType: 'Smart',
    status: 'Optimal',
    loads: ['Refrigeration', 'HVAC', 'Lighting'],
    lastSynced: '9 min ago',
  },
];

/**
 * What we actually hold for each demo site.
 *
 * A half-hourly meter yields measured load; an AMR reads daily, so the demo is
 * honest about having costs but not shape; smart/advanced meters are bill-only
 * until consumption is imported. The dashboard's data-confidence meter reads
 * this, which is why it must differ per site.
 */
function qualityFor(site: Site, index: number): NonNullable<Site['dataQuality']> {
  const jitter = index % 5;
  if (site.meterType === 'Half-hourly') {
    return {
      consumption: 'hh',
      coveragePct: 94 + jitter,
      lastReadingAt: new Date(Date.now() - (1 + jitter) * 30 * 60 * 1000).toISOString(),
    };
  }
  if (site.meterType === 'AMR') {
    return {
      consumption: 'bill-only',
      coveragePct: 68 + jitter,
      lastReadingAt: new Date(Date.now() - (2 + jitter) * 24 * 60 * 60 * 1000).toISOString(),
    };
  }
  return { consumption: 'bill-only', coveragePct: 51 + jitter };
}

export const sites: Site[] = RAW_SITES.map((site, index) => ({
  ...site,
  dataQuality: qualityFor(site, index),
}));

export const invoices: Invoice[] = [
  {
    id: 'INV-2026-0401',
    siteId: 's1',
    supplier: 'British Gas Lite',
    period: 'Mar 2026',
    consumptionKwh: 41200,
    unitRateP: 24.6,
    standingChargeP: 74.5,
    total: 10158.3,
    status: 'Flagged',
    issues: [
      {
        type: 'Abnormal consumption',
        detail: 'Consumption is 18% above comparable sites of the same type and floor area.',
        impact: -1240,
      },
      {
        type: 'Tariff discrepancy',
        detail: 'Unit rate is 1.8p/kWh above the contracted rate for this meter.',
        impact: -410,
      },
    ],
  },
  {
    id: 'INV-2026-0402',
    siteId: 's6',
    supplier: 'EDF Energy',
    period: 'Mar 2026',
    consumptionKwh: 92400,
    unitRateP: 27.1,
    standingChargeP: 132.0,
    total: 25081.32,
    status: 'Flagged',
    issues: [
      {
        type: 'Incorrect charge',
        detail: 'Duplicate meter reading adjustment charged in this period.',
        impact: -680,
      },
      {
        type: 'Standing charge',
        detail: 'Standing charge increased without the contractual notice period.',
        impact: -210,
      },
    ],
  },
  {
    id: 'INV-2026-0403',
    siteId: 's11',
    supplier: 'SSE',
    period: 'Mar 2026',
    consumptionKwh: 118900,
    unitRateP: 22.4,
    standingChargeP: 168.5,
    total: 26685.84,
    status: 'Flagged',
    issues: [
      {
        type: 'Abnormal consumption',
        detail: 'Overnight base load is 24% above the modelled baseline — likely refrigeration fault.',
        impact: -1880,
      },
      {
        type: 'Meter issue',
        detail: 'Period reading is estimated, not actual. Request an actual read.',
        impact: 0,
      },
    ],
  },
  {
    id: 'INV-2026-0404',
    siteId: 's2',
    supplier: 'British Gas Lite',
    period: 'Mar 2026',
    consumptionKwh: 33100,
    unitRateP: 23.9,
    standingChargeP: 68.0,
    total: 7931.98,
    status: 'Clean',
    issues: [],
  },
  {
    id: 'INV-2026-0405',
    siteId: 's4',
    supplier: 'npower Business',
    period: 'Feb 2026',
    consumptionKwh: 29600,
    unitRateP: 25.8,
    standingChargeP: 81.0,
    total: 7659.48,
    status: 'Recovered',
    issues: [
      {
        type: 'Unexpected change',
        detail: 'Supplier switched tariff mid-contract. Credit note issued after EnerOS challenge.',
        impact: -320,
      },
    ],
  },
{
    id: 'INV-2026-0406',
    siteId: 's3',
    supplier: 'E.ON Next',
    period: 'Mar 2026',
    consumptionKwh: 14800,
    unitRateP: 26.4,
    standingChargeP: 62.5,
    total: 3926.58,
    status: 'Clean',
    issues: [],
  },
  {
    id: 'INV-2026-0407',
    siteId: 's7',
    supplier: 'ScottishPower',
    period: 'Mar 2026',
    consumptionKwh: 30700,
    unitRateP: 23.2,
    standingChargeP: 70.0,
    total: 7144.1,
    status: 'Clean',
    issues: [],
  },
  {
    id: 'INV-2026-0408',
    siteId: 's9',
    supplier: 'Opus Energy',
    period: 'Feb 2026',
    consumptionKwh: 21900,
    unitRateP: 25.1,
    standingChargeP: 79.5,
    total: 5519.16,
    status: 'Clean',
    issues: [],
  },
  {
    id: 'INV-2026-0409',
    siteId: 's8',
    supplier: 'TotalEnergies',
    period: 'Mar 2026',
    consumptionKwh: 24300,
    unitRateP: 23.6,
    standingChargeP: 71.0,
    total: 5756.81,
    status: 'Flagged',
    issues: [
      {
        type: 'Tariff discrepancy',
        detail: 'Day/night consumption split applied incorrectly against the contracted profile.',
        impact: -260,
      },
    ],
  },
  {
    id: 'INV-2026-0410',
    siteId: 's5',
    supplier: 'Corona Energy',
    period: 'Mar 2026',
    consumptionKwh: 21100,
    unitRateP: 24.9,
    standingChargeP: 66.0,
    total: 5274.36,
    status: 'Clean',
    issues: [],
  },
  {
    id: 'INV-2026-0411',
    siteId: 's10',
    supplier: 'E.ON Next',
    period: 'Mar 2026',
    consumptionKwh: 12300,
    unitRateP: 27.0,
    standingChargeP: 60.0,
    total: 3339.6,
    status: 'Clean',
    issues: [],
  },
  {
    id: 'INV-2026-0412',
    siteId: 's12',
    supplier: 'British Gas Lite',
    period: 'Mar 2026',
    consumptionKwh: 9100,
    unitRateP: 26.8,
    standingChargeP: 58.0,
    total: 2456.78,
    status: 'Clean',
    issues: [],
  },
];

export const actions: OptimisationAction[] = [
  {
    id: 'a1',
    title: 'Move refrigeration defrost cycle',
    asset: 'Refrigeration',
    siteId: 's1',
    fromSchedule: '17:00',
    toSchedule: '22:00',
    monthlySaving: 420,
    confidence: 0.92,
    status: 'Automated',
    rationale:
      'Defrost runs during the 16:00–19:00 peak tariff window. Shifting it to the cheap late-evening window removes peak demand without affecting food-safety temperatures.',
  },
  {
    id: 'a2',
    title: 'Discharge battery during evening peak',
    asset: 'Battery',
    siteId: 's6',
    fromSchedule: 'idle',
    toSchedule: '16:00–19:00',
    monthlySaving: 540,
    confidence: 0.88,
    status: 'Automated',
    rationale:
      'Battery is fully charged from overnight and solar. Discharging across the peak avoids the highest unit rate and reduces DUoS charges.',
  },
  {
    id: 'a3',
    title: 'Pre-heat building earlier',
    asset: 'HVAC',
    siteId: 's6',
    fromSchedule: '17:00',
    toSchedule: '15:30',
    monthlySaving: 310,
    confidence: 0.86,
    status: 'Approved',
    rationale:
      'Pre-heating during the cheaper afternoon rate reaches the same comfort temperature by guest check-in while avoiding peak-rate heating.',
  },
  {
    id: 'a4',
    title: 'Reduce HVAC setpoint by 1°C in low occupancy',
    asset: 'HVAC',
    siteId: 's2',
    fromSchedule: '21°C',
    toSchedule: '20°C',
    monthlySaving: 260,
    confidence: 0.81,
    status: 'Approved',
    rationale:
      'Between 15:00–17:00 occupancy drops below 20%. A 1°C setback is imperceptible to diners and cuts HVAC energy by roughly 8%.',
  },
{
    id: 'a5',
    title: 'Charge EV fleet overnight',
    asset: 'EV fleet',
    siteId: 's6',
    fromSchedule: '19:00–22:00',
    toSchedule: '01:00–04:00',
    monthlySaving: 420,
    confidence: 0.9,
    status: 'Recommended',
    rationale:
      "Tomorrow's electricity price forecast shows a 3-hour cheap window overnight. The fleet is parked and idle, so charging can move with no operational impact.",
  },
  {
    id: 'a6',
    title: 'Shift hot water heating to off-peak',
    asset: 'Hot water',
    siteId: 's11',
    fromSchedule: '05:00',
    toSchedule: '03:00',
    monthlySaving: 180,
    confidence: 0.78,
    status: 'Recommended',
    rationale:
      'Storage capacity covers the morning demand peak. Heating two hours earlier uses off-peak units with no loss of hot-water availability.',
  },
  {
    id: 'a7',
    title: 'Stagger oven pre-heat to solar window',
    asset: 'Solar',
    siteId: 's4',
    fromSchedule: '05:30',
    toSchedule: '10:00',
    monthlySaving: 220,
    confidence: 0.74,
    status: 'Recommended',
    rationale:
      'Mid-morning pre-heat overlaps peak solar generation, so self-consumption rises and exported (lower-value) units fall.',
  },
  {
    id: 'a8',
    title: 'Stagger oven pre-heat across sites',
    asset: 'Kitchen',
    siteId: 's9',
    fromSchedule: '04:45',
    toSchedule: '05:30',
    monthlySaving: 150,
    confidence: 0.7,
    status: 'Recommended',
    rationale:
      'Three bakeries currently start ovens simultaneously, creating a coincident demand spike. Staggering start times cuts maximum demand charges.',
  },
];

export const monthly: MonthlyPoint[] = [
  { month: 'Apr', actual: 88400, expected: 93500 },
  { month: 'May', actual: 86200, expected: 91800 },
  { month: 'Jun', actual: 83100, expected: 89400 },
  { month: 'Jul', actual: 79800, expected: 86200 },
  { month: 'Aug', actual: 77400, expected: 84100 },
  { month: 'Sep', actual: 80200, expected: 87900 },
  { month: 'Oct', actual: 84600, expected: 93100 },
  { month: 'Nov', actual: 91200, expected: 100200 },
  { month: 'Dec', actual: 97800, expected: 106400 },
  { month: 'Jan', actual: 92300, expected: 101100 },
  { month: 'Feb', actual: 85600, expected: 94800 },
  { month: 'Mar', actual: 81420, expected: 91600 },
];

export const assetMix: AssetSlice[] = [
  { asset: 'HVAC', kwh: 100200, spend: 26050 },
  { asset: 'Refrigeration', kwh: 81300, spend: 21150 },
  { asset: 'Kitchen & ovens', kwh: 43800, spend: 11400 },
  { asset: 'Hot water', kwh: 37600, spend: 9780 },
  { asset: 'Lighting', kwh: 28200, spend: 7330 },
  { asset: 'EV charging', kwh: 15700, spend: 4070 },
  { asset: 'Other & standby', kwh: 6300, spend: 1640 },
];

export const plans: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    pricePerSite: 29,
    tagline: 'Find and fix what you are wasting.',
    features: [
      'Bill auditing and error detection',
      'Live monitoring dashboard',
      'AI energy assistant (Copilot)',
      'Anomaly and overnight-waste detection',
      'Monthly cost-saving plan',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    pricePerSite: 99,
    tagline: 'Continuously reduce what you spend.',
    highlight: true,
    features: [
      'Everything in Starter',
      'Half-hourly consumption analysis',
      'Consumption and price forecasting',
      'Tariff optimisation and dispute letters',
      'Verified savings reports',
      'Multi-site management',
    ],
  },
  {
    id: 'autonomous',
    name: 'Autonomous',
    pricePerSite: 199,
    tagline: 'Let EnerOS run the eligible assets for you.',
    features: [
      'Everything in Growth',
      'Automated EV charger control (with approval)',
      'Battery optimisation',
      'Flexibility market participation',
      'Advanced integrations (BMS, VPP, hardware)',
      'Safety-limited: never refrigeration or alarms',
    ],
  },
];

/** Supplier names available when "uploading" a new invoice in the demo. */
export const suppliers = [
  'British Gas Lite',
  'EDF Energy',
  'SSE',
  'npower Business',
  'E.ON Next',
  'ScottishPower',
  'Opus Energy',
  'Corona Energy',
  'TotalEnergies',
];

/** Look up a site by id. */
export const getSite = (id: string): Site | undefined => sites.find((s) => s.id === id);

/** Total annual spend across the portfolio (GBP). */
export const annualSpendTotal: number = sites.reduce((sum, s) => sum + s.annualSpend, 0);
/**
 * Demo supply contracts, dated relative to `now` so the renewal timeline is
 * always meaningful: one out of contract, one inside its notice window, a few
 * in the renewal window and the rest secure.
 */
export function demoContracts(now: Date = new Date()) {
  const day = 86_400_000;
  const at = (offsetDays: number) => new Date(now.getTime() + offsetDays * day).toISOString().slice(0, 10);
  const rows: Array<{
    siteId: string;
    supplier: string;
    tariffType: string;
    startOffset: number;
    endOffset: number;
    unitRateP: number;
    standingChargeP: number;
    noticeDays: number;
    annualKwh: number;
    notes?: string;
  }> = [
    { siteId: 's1', supplier: 'British Gas Lite', tariffType: 'fixed', startOffset: -700, endOffset: 52, unitRateP: 24.6, standingChargeP: 74.5, noticeDays: 30, annualKwh: 494000 },
    { siteId: 's2', supplier: 'EDF Energy', tariffType: 'fixed', startOffset: -400, endOffset: 330, unitRateP: 22.9, standingChargeP: 68.0, noticeDays: 60, annualKwh: 412000 },
    { siteId: 's3', supplier: 'Octopus Energy for Business', tariffType: 'flexible', startOffset: -300, endOffset: 65, unitRateP: 21.4, standingChargeP: 55.2, noticeDays: 30, annualKwh: 176000 },
    { siteId: 's4', supplier: 'SSE', tariffType: 'deemed', startOffset: -900, endOffset: -40, unitRateP: 31.8, standingChargeP: 96.0, noticeDays: 0, annualKwh: 342000, notes: 'Rolled onto deemed rates after the fixed term lapsed.' },
    { siteId: 's5', supplier: 'E.ON Next', tariffType: 'fixed', startOffset: -200, endOffset: 520, unitRateP: 23.1, standingChargeP: 62.0, noticeDays: 30, annualKwh: 251000 },
    { siteId: 's6', supplier: 'EDF Energy', tariffType: 'pass-through', startOffset: -500, endOffset: 140, unitRateP: 20.7, standingChargeP: 145.0, noticeDays: 90, annualKwh: 1240000 },
    { siteId: 's7', supplier: 'ScottishPower', tariffType: 'fixed', startOffset: -150, endOffset: 580, unitRateP: 22.2, standingChargeP: 61.0, noticeDays: 30, annualKwh: 205000 },
    { siteId: 's8', supplier: 'npower Business', tariffType: 'fixed', startOffset: -620, endOffset: 110, unitRateP: 25.4, standingChargeP: 70.0, noticeDays: 30, annualKwh: 188000 },
  ];
  return rows.map((r, i) => ({
    id: `CT-${String(i + 1).padStart(3, '0')}`,
    siteId: r.siteId,
    supplier: r.supplier,
    fuel: 'Electricity',
    tariffType: r.tariffType,
    startDate: at(r.startOffset),
    endDate: at(r.endOffset),
    unitRateP: r.unitRateP,
    standingChargeP: r.standingChargeP,
    noticeDays: r.noticeDays,
    annualKwh: r.annualKwh,
    reference: `MPAN ${1200000000000 + i * 7919}`,
    notes: r.notes ?? '',
  }));
}

/** Demo budgets: a portfolio budget slightly under run-rate and a few site budgets. */
export function demoBudgets(year: string) {
  return [
    { scope: 'portfolio', year, annualGbp: 1_000_000, alertThresholdPct: 5 },
    { scope: 's1', year, annualGbp: 92_000, alertThresholdPct: 5 },
    { scope: 's4', year, annualGbp: 66_000, alertThresholdPct: 5 },
    { scope: 's6', year, annualGbp: 175_000, alertThresholdPct: 5 },
  ];
}
