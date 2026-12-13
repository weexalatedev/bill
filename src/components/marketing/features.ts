import {
  Activity,
  BatteryCharging,
  BellRing,
  Building2,
  CircuitBoard,
  FileBarChart,
  FileSearch,
  Gauge,
  Leaf,
  MessageSquare,
  PiggyBank,
  ScrollText,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';

export interface Feature {
  icon: typeof Activity;
  title: string;
  body: string;
}

export interface Pillar {
  id: string;
  title: string;
  lede: string;
  features: Feature[];
}

/**
 * The feature catalogue, grouped by the job the customer is hiring EnerOS for.
 * Used by the landing page and /features. Only modules that ship are listed.
 */
export const PILLARS: Pillar[] = [
  {
    id: 'find-money',
    title: 'Find the money',
    lede: 'Overcharges, wrong rates and expensive contracts — caught and priced.',
    features: [
      {
        icon: FileSearch,
        title: 'Bill auditing',
        body: 'Ten deterministic checks per invoice: contracted vs charged rate, the published reference for your region, standing-charge days, arithmetic, VAT and meter-read continuity. Evidence on every finding.',
      },
      {
        icon: TrendingDown,
        title: 'Smart Analysis',
        body: 'Every bill benchmarked against the Ofgem price cap for its region and your own history, with a one-click dispute letter quoting the licence condition.',
      },
      {
        icon: ScrollText,
        title: 'Contracts & renewals',
        body: 'Every supply contract with its end date, notice deadline and rate against the reference. Warned before a site rolls onto deemed rates.',
      },
    ],
  },
  {
    id: 'cut-waste',
    title: 'Cut the waste',
    lede: 'Half-hourly data turned into actions you approve — or let run.',
    features: [
      {
        icon: CircuitBoard,
        title: 'Half-hourly meter data',
        body: 'Import consumption CSVs with a data-quality report, overnight base load, peak demand, anomalies and a baseline-versus-recent verified saving.',
      },
      {
        icon: BatteryCharging,
        title: 'Savings optimiser',
        body: 'Priced actions with schedule changes and model confidence. Recommend → Approve → Automate, and protected assets such as refrigeration are never automated.',
      },
      {
        icon: Gauge,
        title: 'Live UK market',
        body: 'The real half-hourly Agile curve for your distribution region, today’s cheapest and peak windows, and the £ value of shifting flexible load.',
      },
    ],
  },
  {
    id: 'plan-ahead',
    title: 'Plan ahead',
    lede: 'Budgets, forecasts and alerts so nothing is a surprise at quarter end.',
    features: [
      {
        icon: PiggyBank,
        title: 'Budgets & forecast',
        body: 'Annual budgets per site and for the portfolio, a seasonal run-rate forecast, and an alert the moment a site is heading over.',
      },
      {
        icon: BellRing,
        title: 'Alerts inbox',
        body: 'One ranked list of everything that needs a decision — flagged bills, anomalies, renewals, budget overruns and data gaps — with £ at stake.',
      },
      {
        icon: Building2,
        title: 'Multi-site portfolio',
        body: 'Every invoice, action, contract and finding filed per site, with data quality per site so you know what is measured and what is estimated.',
      },
    ],
  },
  {
    id: 'prove-impact',
    title: 'Prove the impact',
    lede: 'Board-ready numbers for finance, and carbon numbers for SECR.',
    features: [
      {
        icon: Leaf,
        title: 'Carbon accounting',
        body: 'Scope 2 and Scope 3 (T&D) tCO₂e per site on DESNZ factors, tonnes avoided by your actions, and the live GB grid intensity.',
      },
      {
        icon: FileBarChart,
        title: 'Reports & exports',
        body: 'A printable monthly performance report and CSV exports of invoices, sites, actions, contracts, carbon and budgets.',
      },
      {
        icon: MessageSquare,
        title: 'Grounded Copilot',
        body: 'Ask about your own numbers. The server computes the figures; the assistant explains them — and says so plainly when it cannot answer.',
      },
    ],
  },
];

/** Flat list (kept for /features and older call sites). */
export const FEATURES: Feature[] = [
  ...PILLARS.flatMap((p) => p.features),
  {
    icon: ShieldCheck,
    title: 'Connections you can pause',
    body: 'Connect Octopus or a Solis inverter once per site, see readiness and yesterday’s findings, and pause a feed at any time.',
  },
  {
    icon: Activity,
    title: 'Live data, no keys',
    body: 'Octopus tariff and NESO carbon feeds are public and key-less, so live prices and grid intensity work from day one.',
  },
];
