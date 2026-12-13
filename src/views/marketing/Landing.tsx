'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  Check,
  ChevronDown,
  FileSearch,
  Gauge,
  Leaf,
  Loader2,
  Lock,
  ScrollText,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { api } from '../../lib/api';
import PlansGrid from '../../components/marketing/PlansGrid';
import { PILLARS, FEATURES } from '../../components/marketing/features';
import type { PlansResponse } from '../../types';
import { cx } from '../../lib/cx';

/** Kept for older imports (`/features` used to read it from here). */
export { FEATURES };

const SHOT = (name: string) => `/screenshots/${name}.webp`;
const SHOT_W = 2200;
const SHOT_H = 1375;

export default function Landing() {
  const [catalogue, setCatalogue] = useState<PlansResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getPlans()
      .then(setCatalogue)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Could not load the plans just now.'),
      );
  }, []);

  return (
    <>
      <Hero />
      <DataSources />
      <ProductTour />
      <Pillars />
      <Spotlights />
      <Principles />
      <HowItWorks />

      <section id="pricing" className="border-t border-neutral-200 bg-surface">
        <div className="mx-auto max-w-content px-4 pt-20 sm:px-6 lg:px-8">
          <SectionIntro
            kicker="Pricing"
            title="Priced per site. Pays for itself on the first bill."
            body="No seats, no setup fee. Every plan includes bill auditing; higher tiers add half-hourly analysis, verified savings reports and approved automation."
            center
          />
        </div>
        {catalogue ? (
          <div className="mx-auto max-w-content px-4 pb-20 pt-10 sm:px-6 lg:px-8">
          <PlansGrid
            plans={catalogue.plans}
            billingPeriod="monthly"
            annualAvailable={catalogue.annualBillingAvailable}
            recommendedId={catalogue.recommendedPlanId}
            ctaHref="/start"
            footnote={`${catalogue.priceBasis}. VAT at ${catalogue.vatRatePct}% is added at checkout.`}
          />
          </div>
        ) : (
          <div className="mx-auto max-w-content px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white py-16 text-sm text-neutral-600">
              {error ? (
                <>
                  Live pricing is unavailable right now —{' '}
                  <Link href="/pricing" className="font-semibold text-ink-900 underline">
                    see the pricing page
                  </Link>
                  .
                </>
              ) : (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading plans…
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <Faq />
      <FinalCta />
    </>
  );
}

/* ── shared bits ─────────────────────────────────────────────────────── */

function SectionIntro({
  kicker,
  title,
  body,
  center,
  dark,
}: {
  kicker: string;
  title: string;
  body?: string;
  center?: boolean;
  dark?: boolean;
}) {
  return (
    <div className={cx('max-w-2xl', center && 'mx-auto text-center')}>
      <p className={cx('text-sm font-semibold', dark ? 'text-[#f0b48f]' : 'text-accent-ink')}>{kicker}</p>
      <h2
        className={cx(
          'mt-2 text-3xl font-semibold leading-[1.1] tracking-tight sm:text-[2.6rem]',
          dark ? 'text-white' : 'text-ink-900',
        )}
      >
        {title}
      </h2>
      {body && (
        <p className={cx('mt-4 text-base leading-relaxed', dark ? 'text-white/70' : 'text-neutral-600')}>
          {body}
        </p>
      )}
    </div>
  );
}

/** A product screenshot in a light browser frame. */
function Screenshot({
  name,
  alt,
  priority,
  className,
  url,
}: {
  name: string;
  alt: string;
  priority?: boolean;
  className?: string;
  url?: string;
}) {
  return (
    <div className={cx('eos-frame', className)}>
      <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-3.5 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" />
        <span className="ml-3 hidden truncate rounded-md bg-white px-3 py-0.5 text-[11px] text-neutral-500 ring-1 ring-neutral-200 sm:block">
          EnerOS · {(url ?? name).replace(/^\w/, (c) => c.toUpperCase())}
        </span>
      </div>
      <Image
        src={SHOT(name)}
        alt={alt}
        width={SHOT_W}
        height={SHOT_H}
        priority={priority}
        sizes="(min-width: 1280px) 1100px, 100vw"
        className="block h-auto w-full"
      />
    </div>
  );
}

/* ── Hero ────────────────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="eos-hero relative overflow-hidden">
      <div className="relative mx-auto max-w-content px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <Link
            href="/features"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur transition-colors hover:bg-white/10"
          >
            <span className="rounded-full bg-accent px-1.5 py-px text-[10px] font-semibold text-white">New</span>
            Budgets, contracts, carbon and alerts
            <ArrowRight className="h-3 w-3" />
          </Link>
          <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
            The energy manager
            <br />
            <span className="text-[#f0b48f]">
              your business never hired.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
            EnerOS audits every bill, watches every site, tracks every contract and carbon tonne — and
            tells you exactly where the money is going. Built for UK SMEs with one site or a hundred.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/start" className="eos-cta px-6 py-3.5 text-sm">
              Check a bill free <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#tour"
              className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/10"
            >
              Take the tour
            </a>
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-white/55">
            <ShieldCheck className="h-3.5 w-3.5" /> No account or card needed to check a bill.
          </p>
        </div>

        <div className="relative mx-auto mt-14 max-w-6xl sm:mt-16">
          <Screenshot
            name="dashboard"
            url="dashboard"
            priority
            alt="The EnerOS dashboard: verified savings, approvals awaiting, automated actions and data confidence for a 12-site portfolio."
            className="relative translate-y-6 rounded-b-none"
          />

          <div className="eos-float absolute -left-4 top-[22%] hidden w-64 rounded-xl border border-neutral-200 bg-white/95 p-3.5 shadow-xl backdrop-blur lg:block">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-issue">
              <BellRing className="h-3.5 w-3.5" /> High · Contracts
            </p>
            <p className="mt-1 text-sm font-semibold text-ink-900">Northgate Bakery is out of contract</p>
            <p className="mt-0.5 text-xs text-neutral-600">Deemed rates · £21,204/yr above reference</p>
          </div>

          <div
            className="eos-float absolute -right-4 top-[48%] hidden w-56 rounded-xl border border-neutral-200 bg-white/95 p-3.5 shadow-xl backdrop-blur lg:block"
            style={{ animationDelay: '-3s' }}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-verified">
              <Leaf className="h-3.5 w-3.5" /> Carbon · SECR ready
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink-900">1,215 tCO₂e</p>
            <p className="text-xs text-neutral-600">15.9 t/yr avoided by approved actions</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Data sources strip ──────────────────────────────────────────────── */

const SOURCES = [
  'Ofgem price cap',
  'Octopus Agile half-hourly prices',
  'NESO Carbon Intensity',
  'DESNZ GHG conversion factors',
  'Elexon weather data',
  'Your own bills and meters',
];

function DataSources() {
  return (
    <section className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-content flex-col items-center gap-5 px-4 py-10 sm:px-6 lg:flex-row lg:gap-10 lg:px-8">
        <p className="shrink-0 text-sm font-medium text-neutral-500">Every number is grounded in</p>
        <div className="relative w-full overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
          <div className="eos-marquee flex w-max gap-10 whitespace-nowrap">
            {[...SOURCES, ...SOURCES].map((s, i) => (
              <span key={`${s}-${i}`} className="flex items-center gap-2 text-sm font-semibold text-ink-900/80">
                <Check className="h-4 w-4 text-verified" /> {s}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-content grid-cols-2 gap-px overflow-hidden border-t border-neutral-200 bg-neutral-200 md:grid-cols-4">
        {[
          ['10', 'deterministic checks on every invoice'],
          ['48', 'half-hours analysed per site, per day'],
          ['14', 'Ofgem regions priced individually'],
          ['0', 'actions taken without your approval'],
        ].map(([n, label]) => (
          <div key={label} className="bg-white px-6 py-7 text-center">
            <p className="font-mono text-4xl font-semibold tabular-nums tracking-tight text-ink-900">{n}</p>
            <p className="mt-1 text-sm text-neutral-600">{label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Product tour (tabbed screenshots) ───────────────────────────────── */

const TOUR = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: Gauge,
    title: 'Your whole portfolio on one screen',
    body: 'Verified savings, what is awaiting approval, what is running automatically and how much of it is backed by real meter data.',
    points: ['Spend vs pre-optimisation baseline', 'Every £ marked verified or estimated', 'Setup checklist until data is complete'],
  },
  {
    id: 'bills',
    label: 'Bill audit',
    icon: FileSearch,
    title: 'Every invoice, checked line by line',
    body: 'Upload a PDF or photo and EnerOS reads it, files it against the right site and audits it against your contract and the published reference.',
    points: ['OCR for scans and photos', 'Overcharges priced in £', 'One-click dispute letter'],
  },
  {
    id: 'alerts',
    label: 'Alerts',
    icon: BellRing,
    title: 'One inbox for every decision',
    body: 'Flagged bills, anomalies, contract renewals, budget overruns and data gaps — ranked by severity and £ at stake, cleared as you act.',
    points: ['Derived live from your data', 'Acknowledge or reopen', 'Bell in every screen'],
  },
  {
    id: 'optimiser',
    label: 'Savings',
    icon: TrendingDown,
    title: 'Savings you approve — or automate',
    body: 'Schedule changes priced in £/month with model confidence. Move each one from recommended to approved to automated, at your pace.',
    points: ['Recommend → Approve → Automate', 'Refrigeration and alarms never automated', 'Committed savings tracked'],
  },
  {
    id: 'contracts',
    label: 'Contracts',
    icon: ScrollText,
    title: 'Never roll onto deemed rates again',
    body: 'Each supply contract with its end date, notice deadline and rate against your region’s reference — and a warning before the window closes.',
    points: ['Renewal stages at a glance', '£/yr above or below reference', 'CSV export for brokers'],
  },
  {
    id: 'budgets',
    label: 'Budgets',
    icon: TrendingDown,
    title: 'Know where the year will land',
    body: 'Set budgets per site and for the portfolio. A seasonal run-rate forecast shows who is on track, at risk or over — months before the invoice does.',
    points: ['Inline budget editing', 'Seasonally-shaped forecast', 'Alerts on overrun'],
  },
  {
    id: 'carbon',
    label: 'Carbon',
    icon: Leaf,
    title: 'Carbon numbers your auditor will accept',
    body: 'Scope 2 and Scope 3 T&D emissions per site on DESNZ factors, with the source of every kWh labelled and tonnes avoided by your actions.',
    points: ['SECR-ready CSV', 'Live GB grid intensity', 'Intensity per £ spent'],
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: Sparkles,
    title: 'A board report in one click',
    body: 'Spend, savings, recoveries, committed actions and carbon in a printable monthly report — plus CSV exports of every dataset.',
    points: ['Print or save as PDF', 'Six CSV exports', 'Formula-injection safe'],
  },
];

function ProductTour() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const item = TOUR[active];

  useEffect(() => {
    if (paused) return undefined;
    const t = window.setTimeout(() => setActive((i) => (i + 1) % TOUR.length), 7000);
    return () => window.clearTimeout(t);
  }, [active, paused]);

  return (
    <section id="tour" className="relative overflow-hidden bg-surface">
      <div className="mx-auto max-w-content px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <SectionIntro
          kicker="Product tour"
          title="Everything a full-time energy manager would do."
          body="Real screens from the product, running on a 12-site hospitality group. Click through — or let it play."
          center
        />

        <div
          className="mt-10 flex flex-wrap justify-center gap-2"
          role="tablist"
          aria-label="Product screens"
          onMouseEnter={() => setPaused(true)}
        >
          {TOUR.map((t, i) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={i === active}
                onClick={() => {
                  setActive(i);
                  setPaused(true);
                }}
                className={cx(
                  'relative inline-flex items-center gap-2 overflow-hidden rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                  i === active
                    ? 'border-ink-900 bg-ink-900 text-white'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:text-ink-900',
                )}
              >
                <Icon className="h-4 w-4" /> {t.label}
                {i === active && !paused && (
                  <span
                    key={active}
                    className="absolute bottom-0 left-0 h-0.5 bg-accent"
                    style={{ animation: 'eos-progress 7s linear forwards' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-10 grid items-center gap-10 lg:grid-cols-[1fr_2.1fr]">
          <div key={item.id} className="eos-rise order-2 lg:order-1">
            <h3 className="text-2xl font-semibold tracking-tight text-ink-900">{item.title}</h3>
            <p className="mt-3 text-base leading-relaxed text-neutral-600">{item.body}</p>
            <ul className="mt-5 space-y-2.5">
              {item.points.map((p) => (
                <li key={p} className="flex items-center gap-2.5 text-sm font-medium text-ink-900">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-verified-tint text-verified">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <Link href="/start" className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
              Start with a free bill check <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="order-1 lg:order-2">
            {TOUR.map((t, i) => (
              <div key={t.id} className={i === active ? 'eos-rise block' : 'hidden'}>
                <Screenshot name={t.id} alt={`EnerOS ${t.label} screen: ${t.title}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Four pillars: every feature ─────────────────────────────────────── */

function Pillars() {
  return (
    <section id="features" className="border-y border-neutral-200 bg-white">
      <div className="mx-auto max-w-content px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionIntro
            kicker="Features"
            title="Twelve modules. One job: lower bills."
            body="Everything here ships today. If it is not built, it is not on this page."
          />
          <Link href="/features" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:underline">
            All features <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {PILLARS.map((pillar, pi) => (
            <div key={pillar.id} className="rounded-[var(--radius-panel)] border border-neutral-200 bg-surface/60 p-6 sm:p-7">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm font-semibold text-accent-ink">0{pi + 1}</span>
                <h3 className="text-xl font-semibold tracking-tight text-ink-900">{pillar.title}</h3>
              </div>
              <p className="mt-1.5 text-sm text-neutral-600">{pillar.lede}</p>
              <div className="mt-5 space-y-3">
                {pillar.features.map(({ icon: Icon, title, body }) => (
                  <div
                    key={title}
                    className="group flex gap-4 rounded-xl border border-neutral-200 bg-white p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-28px_rgba(0,0,0,0.45)]"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-ink-900 text-white transition-colors group-hover:bg-accent">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink-900">{title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-neutral-600">{body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Alternating spotlights ──────────────────────────────────────────── */

const SPOTLIGHTS = [
  {
    shot: 'contracts',
    kicker: 'Contracts & renewals',
    title: 'The most expensive day of the year is the one you miss.',
    body: 'Out-of-contract and deemed rates quietly cost SMEs thousands. EnerOS tracks every end date and notice period, prices each contract against your region’s reference rate and warns you while there is still time to tender.',
    stats: [
      ['£21,204', 'per year caught on one deemed contract in the demo'],
      ['30 days', 'warning before every notice deadline'],
    ],
  },
  {
    shot: 'carbon',
    kicker: 'Carbon',
    title: 'Carbon reporting without the consultant.',
    body: 'Emissions are calculated from the same kWh that drive your bills — metered where you have half-hourly data, bill-backed or estimated where you do not, and always labelled. Export a SECR-ready table in one click.',
    stats: [
      ['Scope 2 + 3', 'location-based, DESNZ 2024 factors'],
      ['t/yr avoided', 'from every approved saving action'],
    ],
  },
  {
    shot: 'budgets',
    kicker: 'Budgets & forecast',
    title: 'See the overspend in March, not in the year-end accounts.',
    body: 'Set a budget for the business and any site. A run-rate forecast shaped by your own seasonality shows where the year will land — and raises an alert as soon as a site is heading over its threshold.',
    stats: [
      ['6 months', 'forward projection'],
      ['Per site', 'budgets, variance and status'],
    ],
  },
];

function Spotlights() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-content space-y-24 px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        {SPOTLIGHTS.map((s, i) => (
          <div key={s.shot} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className={cx(i % 2 === 1 && 'lg:order-2')}>
              <SectionIntro kicker={s.kicker} title={s.title} body={s.body} />
              <div className="mt-8 grid grid-cols-2 gap-4">
                {s.stats.map(([n, label]) => (
                  <div key={label} className="border-l-2 border-accent pl-4">
                    <p className="font-mono text-2xl font-semibold tabular-nums text-ink-900">{n}</p>
                    <p className="mt-0.5 text-sm text-neutral-600">{label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className={cx('relative', i % 2 === 1 && 'lg:order-1')}>
              <div className="absolute -inset-4 rounded-[28px] bg-surface ring-1 ring-inset ring-neutral-200 sm:-inset-6" aria-hidden />
              <Screenshot name={s.shot} alt={`EnerOS ${s.kicker} screen`} className="relative" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Principles ──────────────────────────────────────────────────────── */

function Principles() {
  return (
    <section className="eos-hero relative overflow-hidden">
      <div className="relative mx-auto max-w-content px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <SectionIntro
          kicker="How we earn your trust"
          title="The engine decides. The AI explains. You approve."
          body="Energy is money and safety. EnerOS is built so you can check every number and stop every action."
          dark
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: FileSearch,
              title: 'Deterministic first',
              body: 'Findings come from rules over published data — Ofgem caps, your contract, your meter. The language model narrates; it never invents a figure.',
            },
            {
              icon: ShieldCheck,
              title: 'Evidence on every £',
              body: 'Each saving is marked verified (from your own documents) or estimated (a model or reference did part of the work). Click it to see the arithmetic.',
            },
            {
              icon: Lock,
              title: 'Safe by policy',
              body: 'Automation is opt-in, can be paused in one click and is hard-blocked by the API for refrigeration, alarms and life-safety equipment.',
            },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-[var(--radius-card)] bg-white/[0.05] p-6 ring-1 ring-inset ring-white/10">
              <Icon className="h-5 w-5 text-[#f0b48f]" />
              <h3 className="mt-4 text-lg font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── How it works ────────────────────────────────────────────────────── */

const STEPS = [
  {
    title: 'Check a bill — free',
    body: 'Upload a PDF or photo, or type the figures. See what you could save before you give us anything.',
  },
  {
    title: 'Create your account',
    body: 'Your audit is saved to your first site and re-checked against every future bill. No card yet.',
  },
  {
    title: 'Add sites and data',
    body: 'Add sites, contracts and budgets; connect a smart meter or import half-hourly CSVs.',
  },
  {
    title: 'Approve and save',
    body: 'Approve the actions you like, recover the overcharges, and watch verified savings accumulate.',
  },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white">
      <div className="mx-auto max-w-content px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <SectionIntro
          kicker="How it works"
          title="Prove the saving first. Subscribe second."
          body="You should never be asked to pay before you have seen an audit of your own bill."
          center
        />
        <ol className="relative mt-14 grid gap-8 md:grid-cols-4">
          <div className="absolute left-0 right-0 top-5 hidden h-px bg-neutral-200 md:block" aria-hidden />
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative text-center">
              <span className="relative mx-auto grid h-10 w-10 place-items-center rounded-full bg-ink-900 font-mono text-sm font-semibold text-white ring-8 ring-white">
                {i + 1}
              </span>
              <h3 className="mt-5 text-base font-semibold text-ink-900">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-[16rem] text-sm leading-relaxed text-neutral-600">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── FAQ ─────────────────────────────────────────────────────────────── */

const FAQ = [
  {
    q: 'Do I need a smart meter?',
    a: 'No. EnerOS starts from your bills. A smart or half-hourly meter (or a CSV export from your supplier) unlocks load-shape analysis and verified savings, and every figure says which kind of data it came from.',
  },
  {
    q: 'Will EnerOS switch my supplier or change my equipment?',
    a: 'Never without you. Savings actions move from Recommend to Approve to Automate only when you say so, automation can be paused at any time, and the API refuses to automate refrigeration, alarms or life-safety equipment.',
  },
  {
    q: 'How do you work out what I could save?',
    a: 'The engine prices your usage at the published Ofgem reference rate for your region, re-adds the invoice arithmetic, checks VAT and standing-charge days, and compares consumption with your own baseline. The method is published on the Methodology page.',
  },
  {
    q: 'Is the carbon report good enough for SECR?',
    a: 'It uses the UK Government (DESNZ) location-based conversion factors and separates Scope 2 from Scope 3 transmission and distribution losses, which is the structure SECR asks for. Have your auditor review your final disclosure.',
  },
  {
    q: 'Who can see my data?',
    a: 'Only your workspace. Bills and meter data are stored against your account, never sold, and you can export everything as CSV at any time.',
  },
  {
    q: 'Can I cancel?',
    a: 'Yes — cancel from the Subscription page and you keep access to the end of the period you have paid for.',
  },
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="border-t border-neutral-200 bg-white">
      <div className="mx-auto grid max-w-content gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:px-8">
        <SectionIntro
          kicker="FAQ"
          title="Questions owners ask us."
          body="Anything else? Email hello@eneros.app — a person replies."
        />
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {FAQ.map((f, i) => (
            <li key={f.q}>
              <button
                type="button"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
                className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-semibold text-ink-900"
              >
                {f.q}
                <ChevronDown className={cx('h-5 w-5 shrink-0 text-neutral-500 transition-transform', open === i && 'rotate-180')} />
              </button>
              {open === i && <p className="animate-fade-in pb-5 pr-8 text-sm leading-relaxed text-neutral-600">{f.a}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Final CTA ───────────────────────────────────────────────────────── */

function FinalCta() {
  return (
    <section className="bg-white px-4 pb-20 sm:px-6 lg:px-8">
      <div className="eos-hero relative mx-auto max-w-content overflow-hidden rounded-[28px] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Start with the bill in your hand.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/70">
            One bill is enough to see what EnerOS finds. It takes two minutes and you do not need an account.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/start" className="eos-cta px-6 py-3.5 text-sm">
              Check your bill free <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              See the live demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
