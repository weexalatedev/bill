'use client';
import { useEffect, useState } from 'react';
import { Car, Download, Factory, Home, Leaf, Sprout, Trees, Wind } from 'lucide-react';
import { api, type KwhSource, type LiveCarbonResponse } from '../lib/api';
import { useAuthed } from '../lib/useAuthed';
import { useAuth } from '../lib/auth';
import { Badge, Card, ErrorState, SectionHeading, Skeleton, StatCard, type Tone } from '../components/ui';
import { num } from '../lib/format';

const SOURCE: Record<KwhSource, { label: string; tone: Tone }> = {
  metered: { label: 'Metered', tone: 'verified' },
  bill: { label: 'From bills', tone: 'outline' },
  estimate: { label: 'Estimated', tone: 'estimated' },
};

export default function Carbon() {
  const { data, error, loading, reload } = useAuthed((t) => api.getCarbon(t).then((r) => r.carbon));
  const { getToken } = useAuth();
  const [live, setLive] = useState<LiveCarbonResponse | null>(null);

  useEffect(() => {
    api.getLiveCarbon().then(setLive).catch(() => setLive(null));
  }, []);

  if (error && !data) return <ErrorState detail={error} onRetry={() => void reload()} />;
  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (!data) return null;

  const t = data.totals;
  const max = Math.max(...data.sites.map((s) => s.totalTonnes), 1);
  const liveNow = live?.current ?? null;

  return (
    <div className="space-y-6">
      <Card tone="ink" className="p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold text-emerald-200/90">
              <Leaf className="h-4 w-4" /> Annual footprint · electricity
            </p>
            <p className="mt-3 font-mono text-5xl font-semibold tabular-nums tracking-tight text-white sm:text-6xl">
              {t.totalTonnes.toLocaleString('en-GB')}
              <span className="ml-2 text-2xl text-white/60">tCO₂e</span>
            </p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">
              {num(t.annualKwh)} kWh a year across {data.sites.length} sites.{' '}
              {t.measuredSharePct >= 100
                ? 'Every kWh is backed by meter data or bills.'
                : `${t.measuredSharePct}% is backed by meter data or bills; the rest is estimated from spend until you add data.`}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: Trees, value: num(data.equivalents.treesForAYear), label: 'trees to absorb it' },
              { icon: Car, value: `${num(Math.round(data.equivalents.carKm / 1000))}k`, label: 'km by petrol car' },
              { icon: Home, value: String(data.equivalents.homesForAYear), label: 'UK homes a year' },
            ].map(({ icon: Icon, value, label }) => (
              <div key={label} className="rounded-xl bg-white/[0.06] p-3 ring-1 ring-inset ring-white/10">
                <Icon className="h-4 w-4 text-emerald-200/80" />
                <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-white">{value}</p>
                <p className="text-[11px] leading-tight text-white/60">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Scope 2 (location-based)" value={`${t.scope2Tonnes} t`} sub="Purchased electricity" icon={<Factory className="h-5 w-5" />} tone="muted" />
        <StatCard label="Scope 3 · T&D losses" value={`${t.scope3TdTonnes} t`} sub="Category 3, upstream" icon={<Wind className="h-5 w-5" />} tone="muted" />
        <StatCard label="Avoided by your actions" value={`${t.avoidedTonnes} t/yr`} sub="Approved + automated savings" icon={<Sprout className="h-5 w-5" />} tone="verified" />
        <StatCard
          label="GB grid right now"
          value={liveNow && (liveNow.actual ?? liveNow.forecast) != null ? `${liveNow.actual ?? liveNow.forecast} g/kWh` : '—'}
          sub={liveNow?.index ? `Intensity: ${liveNow.index}` : 'NESO Carbon Intensity API'}
          icon={<Leaf className="h-5 w-5" />}
          tone="accent"
        />
      </div>

      <Card>
        <SectionHeading
          title="Emissions by site"
          subtitle="Ranked by total tCO₂e. Intensity per £ spent makes sites of different sizes comparable."
          action={
            <button
              type="button"
              onClick={async () => {
                const token = await getToken();
                if (token) await api.downloadExport(token, 'carbon');
              }}
              className="eos-btn--secondary inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> SECR CSV
            </button>
          }
        />
        <ul className="space-y-3">
          {data.sites.map((s, i) => (
            <li key={s.siteId} className="eos-rise grid items-center gap-3 sm:grid-cols-[minmax(0,14rem)_1fr_auto]" style={{ ['--i' as string]: Math.min(i, 10) }}>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-1">{s.siteName}</p>
                <p className="truncate text-xs text-text-3">
                  {s.city} · {num(s.annualKwh)} kWh
                </p>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-verified"
                  style={{ width: `${(s.totalTonnes / max) * 100}%` }}
                />
              </div>
              <div className="flex items-center gap-2 sm:justify-end">
                <Badge tone={SOURCE[s.source].tone}>{SOURCE[s.source].label}</Badge>
                <span className="w-20 text-right font-mono text-sm font-semibold tabular-nums text-text-1">{s.totalTonnes} t</span>
                <span className="w-24 text-right text-xs tabular-nums text-text-3">{s.kgPerGbp} kg/£</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="text-xs leading-relaxed text-text-2">
        <p className="font-semibold text-text-1">Method</p>
        <p className="mt-1">
          {data.factors.source}: {data.factors.electricityGenerationKgPerKwh} kgCO₂e/kWh for generation (Scope 2) and{' '}
          {data.factors.electricityTdLossesKgPerKwh} kgCO₂e/kWh for transmission &amp; distribution losses (Scope 3).
          kWh per site comes from half-hourly meter data when held, otherwise the average invoice × 12, otherwise
          annual spend ÷ your portfolio&apos;s blended £/kWh. Equivalents are indicative. This export is
          structured for Streamlined Energy and Carbon Reporting (SECR) disclosures.
        </p>
      </Card>
    </div>
  );
}
