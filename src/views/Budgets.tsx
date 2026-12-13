'use client';
import { useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Download, PiggyBank, Target, TrendingUp, X } from 'lucide-react';
import { api, type BudgetLine, type BudgetStatus, type BudgetSummary } from '../lib/api';
import { useAuthed } from '../lib/useAuthed';
import { useAuth } from '../lib/auth';
import { useApp } from '../store';
import { Badge, Card, ErrorState, ProgressBar, SectionHeading, Skeleton, StatCard, type Tone } from '../components/ui';
import { compactGbp, gbp } from '../lib/format';

const STATUS: Record<BudgetStatus, { label: string; tone: Tone }> = {
  'on-track': { label: 'On track', tone: 'verified' },
  'at-risk': { label: 'At risk', tone: 'estimated' },
  over: { label: 'Over budget', tone: 'issue' },
  'no-budget': { label: 'No budget', tone: 'ghost' },
};

export default function Budgets() {
  const { data, error, loading, reload, mutate } = useAuthed((t) => api.getBudgets(t).then((r) => r.budgets));
  const { getToken } = useAuth();
  const { pushToast } = useApp();

  if (error && !data) return <ErrorState detail={error} onRetry={() => void reload()} />;
  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }
  if (!data) return null;

  const save = async (scope: string, value: number | null) => {
    try {
      if (value === null) await mutate((t) => api.clearBudget(t, scope), (r) => r.budgets);
      else await mutate((t) => api.setBudget(t, scope, value), (r) => r.budgets);
      pushToast(value === null ? 'Budget removed.' : 'Budget saved — forecast re-checked.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not save the budget.');
    }
  };

  const p = data.portfolio;
  const usedPct = p.budgetGbp ? (p.forecastGbp / p.budgetGbp) * 100 : 0;
  const monthlyBudget = p.budgetGbp ? p.budgetGbp / 12 : null;
  const overSites = data.sites.filter((s) => s.status === 'over' || s.status === 'at-risk').length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={`Budget ${data.year}`} value={p.budgetGbp ? gbp(p.budgetGbp) : 'Not set'} sub="Whole portfolio" icon={<Target className="h-5 w-5" />} tone="muted" />
        <StatCard
          label="Run-rate forecast"
          value={gbp(p.forecastGbp)}
          sub={p.varianceGbp !== null ? `${p.varianceGbp > 0 ? '+' : ''}${gbp(p.varianceGbp)} vs budget` : 'Set a budget to compare'}
          icon={<TrendingUp className="h-5 w-5" />}
          tone={STATUS[p.status].tone}
        />
        <StatCard label="Sites at risk or over" value={String(overSites)} sub={`of ${data.sites.length} sites`} icon={<PiggyBank className="h-5 w-5" />} tone={overSites ? 'issue' : 'verified'} />
      </div>

      <Card>
        <SectionHeading
          title="Spend and forecast"
          subtitle={data.method}
          action={<Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>}
        />
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.projection.map((d, i) => ({ ...d, key: `${d.month}-${i}` }))} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
              <XAxis dataKey="key" tickFormatter={(k: string) => k.split('-')[0]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#525252' }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#525252' }} tickFormatter={(v: number) => compactGbp(v)} width={60} />
              <Tooltip
                labelFormatter={(k) => String(k).split('-')[0]}
                formatter={(value, name) => [gbp(Number(value)), name === 'actual' ? 'Actual' : 'Forecast']}
                contentStyle={{ borderRadius: 8, border: '1px solid #e5e5e5', fontSize: 12 }}
              />
              <Bar dataKey="actual" fill="#1b1d1f" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Line dataKey="forecast" stroke="#b4501f" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 3, fill: '#b4501f' }} connectNulls />
              {monthlyBudget && (
                <ReferenceLine y={monthlyBudget} stroke="#17663f" strokeDasharray="4 4" label={{ value: 'Monthly budget', position: 'insideTopRight', fontSize: 11, fill: '#17663f' }} />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        {p.budgetGbp && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-text-2">
              <span>Forecast uses {usedPct.toFixed(1)}% of the annual budget</span>
              <span className="font-semibold tabular-nums text-text-1">
                {gbp(p.forecastGbp)} / {gbp(p.budgetGbp)}
              </span>
            </div>
            <ProgressBar value={usedPct} tone={STATUS[p.status].tone} className="mt-1.5 h-2" />
          </div>
        )}
      </Card>

      <Card padded={false}>
        <div className="px-5 pt-5">
          <SectionHeading title="Budgets by scope" subtitle="Set an annual budget for the portfolio or any site. An alert fires when the forecast passes it by more than the threshold." />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-hairline bg-surface text-left text-xs font-semibold text-text-2">
                <th className="px-5 py-2.5">Scope</th>
                <th className="px-3 py-2.5 text-right">Budget</th>
                <th className="px-3 py-2.5 text-right">Forecast</th>
                <th className="px-3 py-2.5 text-right">Variance</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {[p, ...data.sites].map((line) => (
                <BudgetRow key={line.scope} line={line} onSave={save} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={async () => {
            const token = await getToken();
            if (token) await api.downloadExport(token, 'budgets');
          }}
          className="eos-btn--secondary inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export budgets CSV
        </button>
      </div>
    </div>
  );
}

function BudgetRow({ line, onSave }: { line: BudgetLine; onSave: (scope: string, value: number | null) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(line.budgetGbp ? String(line.budgetGbp) : String(Math.round(line.forecastGbp / 1000) * 1000));
  const [busy, setBusy] = useState(false);

  const commit = async (v: number | null) => {
    setBusy(true);
    await onSave(line.scope, v);
    setBusy(false);
    setEditing(false);
  };

  return (
    <tr className={line.scope === 'portfolio' ? 'bg-accent-tint/30 font-semibold' : ''}>
      <td className="px-5 py-3 text-text-1">{line.label}</td>
      <td className="px-3 py-3 text-right">
        {editing ? (
          <div className="flex items-center justify-end gap-1">
            <span className="text-text-3">£</span>
            <input
              autoFocus
              type="number"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && Number(value) > 0) void commit(Number(value));
                if (e.key === 'Escape') setEditing(false);
              }}
              className="w-28 rounded-md border border-neutral-300 px-2 py-1 text-right text-sm tabular-nums"
            />
            <button type="button" disabled={busy || !(Number(value) > 0)} onClick={() => void commit(Number(value))} aria-label="Save budget" className="grid h-7 w-7 place-items-center rounded-md bg-ink-900 text-white disabled:opacity-40">
              <Check className="h-3.5 w-3.5" />
            </button>
            {line.budgetGbp && (
              <button type="button" disabled={busy} onClick={() => void commit(null)} aria-label="Remove budget" className="grid h-7 w-7 place-items-center rounded-md border border-hairline text-text-2">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="tabular-nums text-text-1 underline decoration-dotted underline-offset-4 hover:decoration-solid">
            {line.budgetGbp ? gbp(line.budgetGbp) : 'Set budget'}
          </button>
        )}
      </td>
      <td className="px-3 py-3 text-right tabular-nums text-text-1">{gbp(line.forecastGbp)}</td>
      <td className={`px-3 py-3 text-right tabular-nums ${line.varianceGbp && line.varianceGbp > 0 ? 'text-issue' : 'text-verified'}`}>
        {line.varianceGbp === null ? '—' : `${line.varianceGbp > 0 ? '+' : ''}${gbp(line.varianceGbp)} (${line.variancePct}%)`}
      </td>
      <td className="px-3 py-3">
        <Badge tone={STATUS[line.status].tone}>{STATUS[line.status].label}</Badge>
      </td>
    </tr>
  );
}

export type { BudgetSummary };
