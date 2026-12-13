'use client';
import { useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { api, type ExportKind } from '../lib/api';
import { useAuthed } from '../lib/useAuthed';
import { useAuth } from '../lib/auth';
import { useApp } from '../store';
import { Badge, Card, ErrorState, SectionHeading, Skeleton } from '../components/ui';
import { gbp } from '../lib/format';

const EXPORTS: Array<{ kind: ExportKind; title: string; body: string }> = [
  { kind: 'invoices', title: 'Invoices & audit findings', body: 'Every invoice with its status, issues and £ impact.' },
  { kind: 'sites', title: 'Sites', body: 'Portfolio register with spend, meter and data quality.' },
  { kind: 'actions', title: 'Savings actions', body: 'Recommended, approved and automated actions with £/month.' },
  { kind: 'contracts', title: 'Contracts', body: 'Supply contracts, renewal stage and rate vs reference.' },
  { kind: 'carbon', title: 'Carbon (SECR)', body: 'kWh, Scope 2 and Scope 3 T&D tCO₂e per site.' },
  { kind: 'budgets', title: 'Budgets', body: 'Budget, run-rate forecast and variance by scope.' },
];

export default function Reports() {
  const { data, error, loading, reload } = useAuthed((t) => api.getReport(t).then((r) => r.report));
  const { getToken } = useAuth();
  const { pushToast } = useApp();
  const [downloading, setDownloading] = useState<ExportKind | null>(null);

  const download = async (kind: ExportKind) => {
    setDownloading(kind);
    try {
      const token = await getToken();
      if (token) await api.downloadExport(token, kind);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setDownloading(null);
    }
  };

  if (error && !data) return <ErrorState detail={error} onRetry={() => void reload()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <p className="flex-1 text-sm text-text-2">
          A board-ready monthly summary, generated from live data. Print it or save it as PDF.
        </p>
        <button type="button" onClick={() => window.print()} className="eos-btn px-4 py-2 text-sm">
          <Printer className="h-4 w-4" /> Print / save as PDF
        </button>
      </div>

      {loading && !data ? (
        <Skeleton className="h-[32rem]" />
      ) : data ? (
        <Card className="p-6 sm:p-10 print:border-0 print:shadow-none">
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
            <div>
              <p className="text-xs font-semibold text-accent-ink">EnerOS · Energy performance report</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-text-1">{data.company}</h2>
              <p className="mt-1 text-sm text-text-2">
                Period: {data.period} · {data.sites.length} sites
              </p>
            </div>
            <p className="text-xs text-text-3">
              Generated {new Date(data.generatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
          </header>

          <section className="grid gap-px overflow-hidden rounded-xl bg-hairline sm:grid-cols-2 lg:grid-cols-4 mt-6">
            {[
              ['Spend this month', gbp(data.headline.monthSpendGbp), `expected ${gbp(data.headline.monthExpectedGbp)}`],
              ['Saved this month', gbp(data.headline.monthSavedGbp), `${gbp(data.headline.twelveMonthSavedGbp)} over 12 months`],
              ['Recoverable on bills', gbp(data.headline.recoverableGbp), `${gbp(data.headline.recoveredGbp)} already recovered`],
              ['Committed savings', `${gbp(data.headline.committedMonthlySavingGbp)}/mo`, `${gbp(data.headline.pipelineMonthlySavingGbp)}/mo awaiting approval`],
              ['Annual energy spend', gbp(data.headline.annualSpendGbp), 'across the portfolio'],
              ['Carbon footprint', `${data.headline.totalTonnes} tCO₂e`, 'electricity, per year'],
              ['Carbon avoided', `${data.headline.avoidedTonnes} t/yr`, 'by committed actions'],
              ['Open bill issues', String(data.topIssues.length), 'see the table below'],
            ].map(([label, value, sub]) => (
              <div key={label} className="bg-raised p-4">
                <p className="text-[12px] font-medium text-text-3">{label}</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-text-1">{value}</p>
                <p className="mt-0.5 text-xs text-text-2">{sub}</p>
              </div>
            ))}
          </section>

          <section className="mt-8">
            <SectionHeading title="Sites" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-hairline text-left text-xs font-semibold text-text-2">
                    <th className="py-2 pr-3">Site</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Actual</th>
                    <th className="px-3 py-2 text-right">Expected</th>
                    <th className="px-3 py-2 text-right">Saved</th>
                    <th className="py-2 pl-3 text-right">Flagged bills</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {data.sites.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 text-text-1">
                        {s.name} <span className="text-text-3">· {s.city}</span>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={s.status === 'Anomaly' ? 'issue' : s.status === 'Watch' ? 'estimated' : 'verified'}>{s.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{gbp(s.monthActual)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-text-2">{gbp(s.monthExpected)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-verified">{gbp(s.savedGbp)}</td>
                      <td className="py-2 pl-3 text-right tabular-nums">{s.flaggedInvoices || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {data.topIssues.length > 0 && (
            <section className="mt-8">
              <SectionHeading title="Largest open bill issues" />
              <ul className="divide-y divide-hairline">
                {data.topIssues.map((i) => (
                  <li key={`${i.invoiceId}-${i.type}`} className="flex items-start justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text-1">
                        {i.type} <span className="font-normal text-text-3">· {i.invoiceId} · {i.site}</span>
                      </p>
                      <p className="text-xs text-text-2">{i.detail}</p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-issue">{gbp(i.impactGbp)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8">
            <SectionHeading title="Savings actions" />
            <ul className="divide-y divide-hairline">
              {data.actions.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-text-1">
                    {a.title} <span className="text-text-3">· {a.site}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <Badge tone={a.status === 'Automated' ? 'solid' : a.status === 'Approved' ? 'verified' : 'muted'}>{a.status}</Badge>
                    <span className="w-20 text-right font-mono tabular-nums">{gbp(a.monthlySaving)}/mo</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <footer className="mt-8 border-t border-hairline pt-4 text-[11px] leading-relaxed text-text-3">
            Savings are the difference between expected (baseline) and actual spend. Recoverable amounts are
            audit findings not yet credited by the supplier. Carbon uses DESNZ 2024 location-based factors.
          </footer>
        </Card>
      ) : null}

      <div className="print:hidden">
        <SectionHeading title="Data exports" subtitle="CSV files open in Excel, Google Sheets or your BI tool. Cells are guarded against formula injection." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORTS.map((e) => (
            <button
              key={e.kind}
              type="button"
              onClick={() => void download(e.kind)}
              disabled={downloading !== null}
              className="eos-card group flex items-start gap-3 p-4 text-left disabled:opacity-60"
              data-interactive
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface text-text-1">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-text-1">{e.title}</span>
                <span className="mt-0.5 block text-xs text-text-2">{e.body}</span>
              </span>
              <Download className="mt-1 h-4 w-4 text-text-3 transition-colors group-hover:text-accent" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
