'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../lib/cx';

/**
 * What kind of number is this?
 *
 *   verified  — every input comes from the customer's own documents and the
 *               arithmetic can be shown (baseline vs actual, invoice totals).
 *   estimated — a model or a published reference rate does part of the work.
 *   issue     — a finding: money we believe is wrong until recovered.
 *
 * The dot is drawn by `.eos-evidence[data-state]` in index.css, so the mark and
 * the legend are the same object everywhere.
 */
export type EvidenceState = 'verified' | 'estimated' | 'issue';

const LABEL: Record<EvidenceState, string> = {
  verified: 'Verified',
  estimated: 'Estimated',
  issue: 'Issue',
};

export interface Evidence {
  /** The values that went in, in words. */
  inputs: string[];
  /** The arithmetic, in words. */
  arithmetic: string;
  /** Where the inputs came from. */
  source: string;
}

/**
 * The mark. Without `evidence` it is a dot plus its label; with `evidence` the
 * dot is a summary that opens the drawer holding the calculation.
 */
export default function EvidenceMark({
  state,
  evidence,
  label,
  className,
}: {
  state: EvidenceState;
  evidence?: Evidence;
  /** Show the word beside the dot. Off for dense tables. */
  label?: boolean;
  className?: string;
}) {
  const body = (
    <span className={cx('eos-evidence', className)} data-state={state} role="img" aria-label={LABEL[state]}>
      {label ? LABEL[state] : null}
    </span>
  );

  if (!evidence) return body;
  return <EvidenceDisclosure state={state} evidence={evidence} body={body} />;
}

/**
 * The evidence drawer. Built only from phrasing content (span + button) so the
 * mark is valid HTML wherever a figure sits — including inside a <p>, where a
 * <details>/<div>/<ul> would be a hydration error.
 */
function EvidenceDisclosure({
  state,
  evidence,
  body,
}: {
  state: EvidenceState;
  evidence: Evidence;
  body: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className="eos-evidence-details relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={`${LABEL[state]} — show the evidence`}
        aria-label={`${LABEL[state]} — show the evidence`}
        className="inline-flex cursor-pointer items-center"
      >
        {body}
      </button>
      {open && (
        <span
          role="dialog"
          className="absolute right-0 z-30 mt-2 block w-72 rounded-[var(--radius-card)] border border-hairline bg-raised p-3 text-left font-sans text-base font-normal tracking-normal shadow-[var(--eos-card-shadow)]"
        >
          <span
            className={cx(
              'eos-evidence block text-[11px] font-semibold',
              state === 'verified' && 'text-verified',
              state === 'estimated' && 'text-estimated',
              state === 'issue' && 'text-issue',
            )}
            data-state={state}
          >
            {LABEL[state]}
          </span>
          <span className="mt-2 block space-y-1 text-[11px] leading-relaxed text-text-2">
            {evidence.inputs.map((input) => (
              <span key={input} className="block">
                · {input}
              </span>
            ))}
          </span>
          <span className="mt-2 block border-t border-hairline pt-2 text-[11px] leading-relaxed text-text-2">
            {evidence.arithmetic}
          </span>
          <span className="mt-1.5 block text-[11px] text-text-3">Source: {evidence.source}</span>
        </span>
      )}
    </span>
  );
}

/** A figure with its mark — one format, tabular figures, mark always adjacent. */
export function Money({
  value,
  state,
  evidence,
  className,
}: {
  value: ReactNode;
  state: EvidenceState;
  evidence?: Evidence;
  className?: string;
}) {
  return (
    <span className={cx('inline-flex items-baseline gap-1.5 tabular-nums', className)}>
      <span>{value}</span>
      <EvidenceMark state={state} evidence={evidence} />
    </span>
  );
}
