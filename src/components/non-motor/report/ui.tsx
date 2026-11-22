import { useState } from 'react';
import type { ReactNode } from 'react';
import { toNumber } from '@/lib/non-motor/money-chain';

// Shared look: inputs are flat cells with a hairline border (Word/Excel feel).
export const cellInput =
  'w-full min-h-9 border border-[var(--color-neutral-200)] bg-white px-2 py-1 text-sm text-[var(--color-neutral-900)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';
export const th = 'border border-[var(--color-neutral-300)] bg-[var(--color-neutral-100)] px-2 py-1 text-left text-xs font-semibold';
export const td = 'border border-[var(--color-neutral-300)] px-2 py-1 align-top text-sm';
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

// Keeps the typed text while focused so "1." and "" survive the number round-trip.
export function NumInput({ value, onValue, label, placeholder }: {
  value: number | null; onValue: (n: number | null) => void; label: string; placeholder?: string;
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
        onValue(e.target.value.trim() === '' ? null : toNumber(e.target.value));
      }}
      onBlur={() => setDraft(null)}
      className={`${cellInput} ${moneyCls}`}
    />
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
