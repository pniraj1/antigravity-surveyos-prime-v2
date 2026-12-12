import { useState } from 'react';
import type { ReactNode } from 'react';
import { formatRupees, toNumber } from '@/lib/non-motor/money-chain';

// Shared look: inputs are flat cells with a hairline border (Word/Excel feel).
export const cellInput =
  'w-full min-h-9 border border-[var(--color-neutral-200)] bg-white px-2 py-1 text-sm text-[var(--color-neutral-900)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';
export const th = 'border border-[var(--color-neutral-400)] bg-[var(--color-neutral-100)] px-2 py-1 text-left text-xs font-semibold';
export const td = 'border border-[var(--color-neutral-400)] px-2 py-1 align-top text-sm';
export const moneyCls = 'text-right tabular-nums whitespace-nowrap';
export const reasonNeeded = 'text-xs font-medium text-[var(--color-status-danger)]';

export function IconButton({ label, onClick, disabled, children }: {
  label: string; onClick: () => void; disabled?: boolean; children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-100)] disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-9 items-center gap-1 rounded border border-[var(--color-neutral-200)] bg-white px-3 text-xs font-medium text-[var(--color-neutral-900)] hover:bg-[var(--color-neutral-50)]"
    >
      {children}
    </button>
  );
}

/** A complete number as typed, decimals included (commas and a leading Rs./₹ allowed); null for anything partial or odd. */
function strictNumber(raw: string): number | null {
  const t = raw.replace(/^\s*(rs\.?|₹)/i, '').replace(/[,\s]/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

// Keeps the typed text while focused so "1." and "" survive the number round-trip.
// strict: odd input is not committed (instead of becoming 0); blank still gives null.
export function NumInput({ value, onValue, label, placeholder, strict }: {
  value: number | null; onValue: (n: number | null) => void; label: string; placeholder?: string; strict?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      placeholder={placeholder}
      value={draft ?? (value == null ? '' : String(value))}
      onChange={(e) => {
        setDraft(e.target.value);
        if (e.target.value.trim() === '') return onValue(null);
        const n = strict ? strictNumber(e.target.value) : toNumber(e.target.value);
        if (n !== null) onValue(n);
      }}
      onBlur={() => setDraft(null)}
      className={`${cellInput} ${moneyCls}`}
    />
  );
}

/** A sum the surveyor may type over. The mark and the way back are on screen only; print is the bare figure. */
export function TypedFigure({ label, typed, calc, edit, onType }: {
  label: string; typed: number | null | undefined; calc: number; edit: boolean; onType: (n: number | null) => void;
}) {
  if (!edit) return <>{formatRupees(typed ?? calc)}</>;
  const back = `use calculated ${formatRupees(calc)}`;
  return (
    <div className="min-w-24">
      <div className="flex items-center gap-1">
        {typed != null && <span aria-hidden title="Typed figure" className="text-primary">•</span>}
        <NumInput strict label={label} value={typed ?? null} placeholder={formatRupees(calc)} onValue={onType} />
      </div>
      {typed != null && (
        <button type="button" aria-label={`${back} for ${label}`} onClick={() => onType(null)}
          className="min-h-9 whitespace-normal text-right text-xs font-normal text-primary underline">
          {back}
        </button>
      )}
    </div>
  );
}

// Immutable array helpers
export const replaceAt = <T,>(arr: T[], i: number, next: T): T[] => arr.map((x, j) => (j === i ? next : x));
export const removeAt = <T,>(arr: T[], i: number): T[] => arr.filter((_, j) => j !== i);
export function swap<T>(arr: T[], i: number, j: number): T[] {
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
