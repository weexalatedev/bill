'use client';
import { useMemo, useState } from 'react';
import { AlarmClock, CalendarClock, Download, Pencil, Plus, ScrollText, ShieldCheck, Trash2 } from 'lucide-react';
import {
  api,
  type Contract,
  type ContractDraft,
  type RenewalStage,
  type TariffType,
} from '../lib/api';
import { useAuthed } from '../lib/useAuthed';
import { useAuth } from '../lib/auth';
import { useApp } from '../store';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  ProgressBar,
  SectionHeading,
  Skeleton,
  StatCard,
  controlClass,
  type Tone,
} from '../components/ui';
import { gbp, num } from '../lib/format';
import { cx } from '../lib/cx';

const STAGE: Record<RenewalStage, { label: string; tone: Tone; hint: string }> = {
  'out-of-contract': { label: 'Out of contract', tone: 'issue', hint: 'On deemed or lapsed rates — get quotes now.' },
  'act-now': { label: 'Act now', tone: 'estimated', hint: 'Within 30 days of the notice deadline.' },
  'renewal-window': { label: 'Renewal window', tone: 'accent', hint: 'Ends within six months — start tendering.' },
  secure: { label: 'Secure', tone: 'verified', hint: 'Fixed for now.' },
};

const STAGE_ORDER: RenewalStage[] = ['out-of-contract', 'act-now', 'renewal-window', 'secure'];

const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Contracts() {
  const { data, error, loading, reload } = useAuthed((t) => api.getContracts(t));
  const { getToken } = useAuth();
  const { pushToast } = useApp();
  const [editing, setEditing] = useState<Contract | 'new' | null>(null);
  const [stageFilter, setStageFilter] = useState<RenewalStage | 'all'>('all');

  const contracts = data?.contracts ?? [];
  const sorted = useMemo(
    () =>
      [...contracts]
        .filter((c) => stageFilter === 'all' || c.stage === stageFilter)
        .sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage) || a.daysToEnd - b.daysToEnd),
    [contracts, stageFilter],
  );

  const urgent = contracts.filter((c) => c.stage === 'act-now' || c.stage === 'out-of-contract');
  const annualCost = contracts.reduce((s, c) => s + (c.annualCostGbp ?? 0), 0);
  const aboveRef = contracts.reduce((s, c) => s + Math.max(0, c.vsReferenceGbp ?? 0), 0);

  const remove = async (c: Contract) => {
    if (!window.confirm(`Delete the ${c.supplier} contract for ${c.siteName}?`)) return;
    const token = await getToken();
    if (!token) return;
    await api.deleteContract(token, c.id);
    pushToast('Contract deleted.');
    void reload();
  };

  const exportCsv = async () => {
    const token = await getToken();
    if (token) await api.downloadExport(token, 'contracts');
  };

  if (error && !data) return <ErrorState detail={error} onRetry={() => void reload()} />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Contracts tracked" value={loading && !data ? '—' : String(contracts.length)} sub={`${data?.uncoveredSites.length ?? 0} sites without one`} icon={<ScrollText className="h-5 w-5" />} tone="muted" />
        <StatCard label="Need action" value={loading && !data ? '—' : String(urgent.length)} sub="Out of contract or notice due" icon={<AlarmClock className="h-5 w-5" />} tone={urgent.length ? 'issue' : 'verified'} />
        <StatCard label="Annual cost under contract" value={loading && !data ? '—' : gbp(annualCost)} sub="Where rate and kWh are known" icon={<CalendarClock className="h-5 w-5" />} tone="muted" />
        <StatCard label="Above reference rate" value={loading && !data ? '—' : `${gbp(aboveRef)}/yr`} sub="vs Ofgem cap for each region" icon={<ShieldCheck className="h-5 w-5" />} tone="accent" />
      </div>

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 border-b border-hairline px-5 py-3">
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...STAGE_ORDER] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStageFilter(s)}
                className={cx(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  stageFilter === s ? 'border-ink-900 bg-ink-900 text-white' : 'border-hairline text-text-2 hover:text-text-1',
                )}
              >
                {s === 'all' ? 'All' : STAGE[s].label}
                {s !== 'all' && (
                  <span className="ml-1.5 tabular-nums opacity-70">{contracts.filter((c) => c.stage === s).length}</span>
                )}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <button type="button" onClick={() => void exportCsv()} className="eos-btn--secondary inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 text-xs font-semibold">
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button type="button" onClick={() => setEditing('new')} className="eos-btn px-3 py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add contract
          </button>
        </div>

        {loading && !data ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No contracts yet" hint="Add each site's supply contract so EnerOS can warn you before the renewal window closes." />
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {sorted.map((c, i) => (
              <li key={c.id} className="eos-rise grid gap-4 px-5 py-4 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-center" style={{ ['--i' as string]: Math.min(i, 8) }}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-text-1">{c.siteName}</p>
                    <Badge tone={STAGE[c.stage].tone}>{STAGE[c.stage].label}</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-text-2">
                    {c.supplier} · {c.fuel} · <span className="capitalize">{c.tariffType}</span>
                    {c.reference ? ` · ${c.reference}` : ''}
                  </p>
                  {c.notes && <p className="mt-1 text-xs text-text-3">{c.notes}</p>}
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-text-3">
                    <span>{fmtDate(c.startDate)}</span>
                    <span>{fmtDate(c.endDate)}</span>
                  </div>
                  <ProgressBar value={c.progressPct} tone={STAGE[c.stage].tone} className="mt-1.5" />
                  <p className="mt-1.5 text-xs text-text-2">
                    {c.daysToEnd < 0
                      ? `Ended ${Math.abs(c.daysToEnd)} days ago`
                      : `${c.daysToEnd} days left · notice by ${fmtDate(c.noticeDeadline)}`}
                  </p>
                </div>
                <div className="text-sm">
                  <p className="font-mono tabular-nums text-text-1">
                    {c.unitRateP != null ? `${c.unitRateP.toFixed(2)}p/kWh` : '—'}
                    {c.referenceUnitRateP != null && (
                      <span className="ml-1.5 text-xs text-text-3">ref {c.referenceUnitRateP.toFixed(2)}p</span>
                    )}
                  </p>
                  <p className={cx('mt-0.5 text-xs font-semibold', (c.vsReferenceGbp ?? 0) > 0 ? 'text-issue' : 'text-verified')}>
                    {c.vsReferenceGbp == null
                      ? 'Add kWh to price it'
                      : c.vsReferenceGbp > 0
                        ? `${gbp(c.vsReferenceGbp)}/yr above reference`
                        : `${gbp(Math.abs(c.vsReferenceGbp))}/yr below reference`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setEditing(c)} aria-label="Edit contract" className="grid h-8 w-8 place-items-center rounded-md text-text-2 hover:bg-surface hover:text-text-1">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => void remove(c)} aria-label="Delete contract" className="grid h-8 w-8 place-items-center rounded-md text-text-2 hover:bg-issue-tint hover:text-issue">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {data && data.uncoveredSites.length > 0 && (
        <Card>
          <SectionHeading title="Sites without a contract on file" subtitle="Without an end date, EnerOS cannot warn you before a site rolls onto deemed rates." />
          <div className="flex flex-wrap gap-2">
            {data.uncoveredSites.map((s) => (
              <Badge key={s.id} tone="outline">
                {s.name}
                {s.city ? ` · ${s.city}` : ''}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      <ContractModal
        key={editing === 'new' ? 'new' : editing?.id ?? 'none'}
        open={editing !== null}
        initial={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          pushToast('Contract saved.');
          void reload();
        }}
      />
    </div>
  );
}

function ContractModal({
  open,
  initial,
  onClose,
  onSaved,
}: {
  open: boolean;
  initial: Contract | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { sites } = useApp();
  const { getToken } = useAuth();
  const today = new Date().toISOString().slice(0, 10);
  const nextYear = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  const [draft, setDraft] = useState<ContractDraft>(
    initial ?? {
      siteId: sites[0]?.id ?? '',
      supplier: '',
      fuel: 'Electricity',
      tariffType: 'fixed',
      startDate: today,
      endDate: nextYear,
      unitRateP: null,
      standingChargeP: null,
      noticeDays: 30,
      annualKwh: null,
      reference: '',
      notes: '',
    },
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ContractDraft>(key: K, value: ContractDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not signed in');
      const body: ContractDraft = {
        siteId: draft.siteId,
        supplier: draft.supplier,
        fuel: draft.fuel,
        tariffType: draft.tariffType,
        startDate: draft.startDate,
        endDate: draft.endDate,
        unitRateP: draft.unitRateP,
        standingChargeP: draft.standingChargeP,
        noticeDays: draft.noticeDays,
        annualKwh: draft.annualKwh,
        reference: draft.reference || undefined,
        notes: draft.notes || undefined,
      };
      if (initial) await api.updateContract(token, initial.id, body);
      else await api.createContract(token, body);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the contract.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit contract' : 'Add a supply contract'}
      description="EnerOS watches the end date and notice period, and prices the rate against your region's reference."
      footer={
        <>
          <button type="button" onClick={onClose} className="eos-btn--secondary rounded-[var(--radius-control)] px-4 py-2 text-sm font-semibold">
            Cancel
          </button>
          <button type="button" onClick={() => void save()} disabled={saving || !draft.supplier || !draft.siteId} className="eos-btn px-4 py-2 text-sm disabled:opacity-50">
            {saving ? 'Saving…' : 'Save contract'}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Site">
          <select className={controlClass} value={draft.siteId} onChange={(e) => set('siteId', e.target.value)}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.city ? ` · ${s.city}` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Supplier">
          <input className={controlClass} value={draft.supplier} onChange={(e) => set('supplier', e.target.value)} placeholder="e.g. EDF Energy" />
        </Field>
        <Field label="Fuel">
          <select className={controlClass} value={draft.fuel} onChange={(e) => set('fuel', e.target.value as ContractDraft['fuel'])}>
            <option>Electricity</option>
            <option>Gas</option>
          </select>
        </Field>
        <Field label="Tariff type">
          <select className={controlClass} value={draft.tariffType} onChange={(e) => set('tariffType', e.target.value as TariffType)}>
            <option value="fixed">Fixed</option>
            <option value="flexible">Flexible</option>
            <option value="pass-through">Pass-through</option>
            <option value="deemed">Deemed / out of contract</option>
          </select>
        </Field>
        <Field label="Start date">
          <input type="date" className={controlClass} value={draft.startDate} onChange={(e) => set('startDate', e.target.value)} />
        </Field>
        <Field label="End date">
          <input type="date" className={controlClass} value={draft.endDate} onChange={(e) => set('endDate', e.target.value)} />
        </Field>
        <Field label="Unit rate (p/kWh)">
          <input type="number" step="0.01" className={controlClass} value={draft.unitRateP ?? ''} onChange={(e) => set('unitRateP', numOrNull(e.target.value))} />
        </Field>
        <Field label="Standing charge (p/day)">
          <input type="number" step="0.01" className={controlClass} value={draft.standingChargeP ?? ''} onChange={(e) => set('standingChargeP', numOrNull(e.target.value))} />
        </Field>
        <Field label="Annual consumption (kWh)" hint={draft.annualKwh ? `${num(draft.annualKwh)} kWh` : 'Needed to price the contract'}>
          <input type="number" className={controlClass} value={draft.annualKwh ?? ''} onChange={(e) => set('annualKwh', numOrNull(e.target.value))} />
        </Field>
        <Field label="Notice period (days)">
          <input type="number" className={controlClass} value={draft.noticeDays} onChange={(e) => set('noticeDays', Number(e.target.value) || 0)} />
        </Field>
        <Field label="Reference (MPAN / account)">
          <input className={controlClass} value={draft.reference ?? ''} onChange={(e) => set('reference', e.target.value)} />
        </Field>
        <Field label="Notes">
          <input className={controlClass} value={draft.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
      {error && <p className="mt-4 rounded-md bg-issue-tint px-3 py-2 text-sm font-medium text-issue">{error}</p>}
    </Modal>
  );
}
