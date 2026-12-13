'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCheck,
  Database,
  FileWarning,
  PiggyBank,
  RotateCcw,
  ScrollText,
  TrendingDown,
} from 'lucide-react';
import { api, type AlertKind, type AlertSeverity, type EnergyAlert } from '../lib/api';
import { useAuthed } from '../lib/useAuthed';
import { Badge, Card, EmptyState, ErrorState, Skeleton, StatCard, type Tone } from '../components/ui';
import { gbp } from '../lib/format';
import { cx } from '../lib/cx';

const KIND_META: Record<AlertKind, { label: string; icon: typeof FileWarning }> = {
  invoice: { label: 'Invoices', icon: FileWarning },
  site: { label: 'Sites', icon: Building2 },
  contract: { label: 'Contracts', icon: ScrollText },
  budget: { label: 'Budgets', icon: PiggyBank },
  action: { label: 'Savings', icon: TrendingDown },
  data: { label: 'Data', icon: Database },
};

const SEVERITY_TONE: Record<AlertSeverity, Tone> = { high: 'issue', medium: 'estimated', low: 'muted' };

type View = 'open' | 'acknowledged' | 'all';

export default function Alerts() {
  const { data, error, loading, reload, mutate } = useAuthed((t) => api.getAlerts(t));
  const [view, setView] = useState<View>('open');
  const [kind, setKind] = useState<AlertKind | 'all'>('all');
  const [busy, setBusy] = useState<string | null>(null);

  const alerts = data?.alerts ?? [];
  const visible = useMemo(
    () =>
      alerts.filter(
        (a) =>
          (view === 'all' || (view === 'open' ? !a.acknowledged : a.acknowledged)) &&
          (kind === 'all' || a.kind === kind),
      ),
    [alerts, view, kind],
  );

  const open = alerts.filter((a) => !a.acknowledged);
  const high = open.filter((a) => a.severity === 'high').length;
  const atStake = open.reduce((s, a) => s + Math.max(0, a.impactGbp ?? 0), 0);
  const kinds = Array.from(new Set(alerts.map((a) => a.kind)));

  const act = async (id: string, fn: (token: string) => ReturnType<typeof api.getAlerts>) => {
    setBusy(id);
    try {
      await mutate(fn, (r) => r);
    } finally {
      setBusy(null);
    }
  };

  if (error && !data) return <ErrorState detail={error} onRetry={() => void reload()} />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Open alerts" value={loading && !data ? '—' : String(open.length)} sub={`${alerts.length} in total`} />
        <StatCard label="High severity" value={loading && !data ? '—' : String(high)} sub="Act on these first" />
        <StatCard label="£ at stake" value={loading && !data ? '—' : gbp(atStake)} sub="Sum of priced open alerts" />
      </div>

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 border-b border-hairline px-5 py-3">
          <div className="flex rounded-[var(--radius-control)] border border-hairline p-0.5 text-xs font-semibold">
            {(['open', 'acknowledged', 'all'] as View[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cx(
                  'rounded-md px-3 py-1.5 capitalize transition-colors',
                  view === v ? 'bg-ink-900 text-white' : 'text-text-2 hover:text-text-1',
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as AlertKind | 'all')}
            className="rounded-[var(--radius-control)] border border-hairline bg-raised px-3 py-1.5 text-xs font-semibold text-text-1"
            aria-label="Filter by type"
          >
            <option value="all">All types</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {KIND_META[k].label}
              </option>
            ))}
          </select>
          <div className="flex-1" />
          <button
            type="button"
            disabled={open.length === 0 || busy !== null}
            onClick={() => void act('all', (t) => api.ackAllAlerts(t))}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-raised px-3 py-1.5 text-xs font-semibold text-text-1 transition-colors hover:bg-surface disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Acknowledge all
          </button>
        </div>

        {loading && !data ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={view === 'open' ? 'Nothing needs your attention' : 'No alerts here'}
              hint="Alerts are derived from your invoices, sites, contracts, budgets and data — they appear the moment something changes."
            />
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {visible.map((a, i) => (
              <AlertRow
                key={a.id}
                alert={a}
                index={i}
                busy={busy === a.id}
                onAck={() =>
                  void act(a.id, (t) => (a.acknowledged ? api.unackAlert(t, a.id) : api.ackAlert(t, a.id)))
                }
              />
            ))}
          </ul>
        )}
      </Card>

      <p className="text-xs text-text-3">
        Alerts are computed on the server from your live data on every load — nothing is stored but
        your acknowledgements, so a fixed problem disappears on its own.
      </p>
    </div>
  );
}

function AlertRow({
  alert,
  index,
  busy,
  onAck,
}: {
  alert: EnergyAlert;
  index: number;
  busy: boolean;
  onAck: () => void;
}) {
  const meta = KIND_META[alert.kind];
  const Icon = meta.icon;
  return (
    <li
      className={cx('eos-rise flex items-start gap-4 px-5 py-4', alert.acknowledged && 'opacity-60')}
      style={{ ['--i' as string]: Math.min(index, 8) }}
    >
      <span
        className={cx(
          'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg',
          alert.severity === 'high'
            ? 'bg-issue-tint text-issue'
            : alert.severity === 'medium'
              ? 'bg-estimated-tint text-estimated'
              : 'bg-surface text-text-2',
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-text-1">{alert.title}</p>
          <Badge tone={SEVERITY_TONE[alert.severity]} className="capitalize">
            {alert.severity}
          </Badge>
          <Badge tone="ghost">{meta.label}</Badge>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-text-2">{alert.detail}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Link
            href={alert.href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
          >
            Open <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={onAck}
            disabled={busy}
            className="inline-flex items-center gap-1 text-xs font-semibold text-text-2 hover:text-text-1 disabled:opacity-50"
          >
            {alert.acknowledged ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" /> Reopen
              </>
            ) : (
              <>
                <CheckCheck className="h-3.5 w-3.5" /> Acknowledge
              </>
            )}
          </button>
        </div>
      </div>
      {alert.impactGbp !== null && alert.impactGbp > 0 && (
        <div className="shrink-0 text-right">
          <p className="font-mono text-sm font-semibold tabular-nums text-text-1">{gbp(alert.impactGbp)}</p>
          <p className="text-[11px] text-text-3">{alert.kind === 'action' ? 'per month' : 'at stake'}</p>
        </div>
      )}
    </li>
  );
}
