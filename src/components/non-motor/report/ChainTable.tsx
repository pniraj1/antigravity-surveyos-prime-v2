import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { ChainStep, LineItem, TotalOverrides } from '@/types/non-motor';
import { computeChain, formatRupees } from '@/lib/non-motor/money-chain';
import {
  IconButton, Label, NumInput, TypedFigure, cellInput, moneyCls, reasonNeeded, removeAt, replaceAt, swap, td, th,
} from './ui';

interface Props {
  lines: LineItem[];
  chain: ChainStep[];
  grossAfterStepId: string | null;
  sumInsured: number;
  totals: TotalOverrides | undefined;
  labels?: Record<string, string>;
  edit: boolean;
  onChange: (next: { chain: ChainStep[]; grossAfterStepId: string | null; totalOverrides?: TotalOverrides }) => void;
  onLabels?: (labels: Record<string, string>) => void;
}

const OF_TEXT = { running: 'running total', sumInsured: 'sum insured' } as const;

/** What a printed row says: the step's own parameters, never numbers typed into the label. */
export function printedLabel(s: ChainStep): string {
  if (s.override != null) return s.label; // "@ 10%" could contradict a typed figure
  switch (s.kind) {
    case 'add-pct':
    case 'deduct-pct': return `${s.label} @ ${s.pct}%`;
    case 'deduct-amount': return s.label;
    case 'excess': {
      if (s.flat != null || s.pct == null) return s.label;
      const of = s.of === 'base' ? `₹${formatRupees(s.base ?? 0)}` : OF_TEXT[s.of];
      return `${s.label} @ ${s.pct}% of ${of}${s.min != null ? `, min ₹${formatRupees(s.min)}` : ''}`;
    }
  }
}

const NEEDS_REASON: ChainStep['kind'][] = ['deduct-pct', 'deduct-amount', 'excess'];

function newStep(kind: ChainStep['kind']): ChainStep {
  const id = crypto.randomUUID();
  switch (kind) {
    case 'add-pct': return { id, kind, label: 'Add: loading', pct: 0, reason: '' };
    case 'deduct-pct': return { id, kind, label: 'Less: deduction', pct: 0, reason: '' };
    case 'deduct-amount': return { id, kind, label: 'Less: ', amount: 0, reason: '' };
    case 'excess': return { id, kind, label: 'Less: Excess', reason: '', flat: null, pct: null, of: 'running', base: null, min: null };
  }
}

export function ChainTable({ lines, chain, grossAfterStepId, sumInsured, totals, labels, edit, onChange, onLabels }: Props) {
  const result = computeChain(lines, chain, grossAfterStepId, { sumInsured, totals });
  const markerFound = grossAfterStepId != null && chain.some((s) => s.id === grossAfterStepId);
  // A typed Gross belongs to one place in the chain: forget it when the gross point is changed or moved.
  const emit = (c: ChainStep[], g: string | null = grossAfterStepId, moved = false) => onChange({
    chain: c,
    grossAfterStepId: g,
    ...((moved || g !== grossAfterStepId) && totals?.gross != null && { totalOverrides: { ...totals, gross: null } }),
  });
  const move = (i: number, j: number) =>
    emit(swap(chain, i, j), grossAfterStepId, [chain[i].id, chain[j].id].includes(grossAfterStepId ?? ''));
  const typeTotal = (key: 'gross' | 'net') => (n: number | null) =>
    onChange({ chain, grossAfterStepId, totalOverrides: { ...totals, [key]: n } });

  const grossRow = (
    <tr key="gross" className="bg-[var(--color-neutral-100)] font-semibold">
      <td className={td} colSpan={2}>
        <Label k="chain.gross" name="Gross Assessed Loss label" fallback="Gross Assessed Loss" labels={labels} edit={edit} onChange={onLabels} />
      </td>
      <td className={`${td} ${moneyCls}`}>
        {markerFound ? (
          <TypedFigure label="Gross Assessed Loss" typed={totals?.gross} calc={result.grossCalc} edit={edit} onType={typeTotal('gross')} />
        ) : formatRupees(result.grossAssessed)}
      </td>
      {edit && <td className={td} />}
    </tr>
  );

  const params = (s: ChainStep, i: number) => {
    const set = (next: ChainStep) => emit(replaceAt(chain, i, next));
    if (s.kind === 'add-pct' || s.kind === 'deduct-pct') {
      return <NumInput label={`Percent for ${s.label}`} value={s.pct} onValue={(n) => set({ ...s, pct: n ?? 0 })} />;
    }
    if (s.kind === 'deduct-amount') {
      return <NumInput label={`Amount for ${s.label}`} value={s.amount} onValue={(n) => set({ ...s, amount: n ?? 0 })} />;
    }
    return (
      <div className="flex flex-wrap gap-1">
        <NumInput label={`Flat amount for ${s.label}`} placeholder="Flat" value={s.flat} onValue={(n) => set({ ...s, flat: n })} />
        <NumInput label={`Percent for ${s.label}`} placeholder="%" value={s.pct} onValue={(n) => set({ ...s, pct: n })} />
        <select aria-label={`Excess of for ${s.label}`} className={cellInput} value={s.of}
          onChange={(e) => set({ ...s, of: e.target.value as 'running' | 'sumInsured' | 'base' })}>
          <option value="running">of running total</option>
          <option value="sumInsured">of sum insured</option>
          <option value="base">of base amount</option>
        </select>
        {s.of === 'base' && <NumInput label={`Base for ${s.label}`} placeholder="Base" value={s.base} onValue={(n) => set({ ...s, base: n })} />}
        <NumInput label={`Minimum for ${s.label}`} placeholder="Min" value={s.min} onValue={(n) => set({ ...s, min: n })} />
      </div>
    );
  };

  return (
    <div className="my-3">
      {edit && (
        <label className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          Show Gross Assessed Loss after
          <select aria-label="Gross Assessed Loss position" className={`${cellInput} w-auto`} value={markerFound ? grossAfterStepId! : ''}
            onChange={(e) => emit(chain, e.target.value || null)}>
            <option value="">Total of line items</option>
            {chain.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr>
              <th className={th}>Particulars</th>
              <th className={th}>Reason</th>
              <th className={`${th} text-right`}>Amount (₹)</th>
              {edit && <th className={th}>Edit</th>}
            </tr>
          </thead>
          <tbody>
            <tr className="font-semibold">
              <td className={td}>
                <Label k="chain.linesTotal" name="Total of line items label" fallback="Total of line items (assessed)" labels={labels} edit={edit} onChange={onLabels} />
              </td>
              <td className={td} />
              <td className={`${td} ${moneyCls}`}>{formatRupees(result.assessedLinesTotal)}</td>
              {edit && <td className={td} />}
            </tr>
            {!markerFound && grossRow}
            {chain.map((s, i) => {
              const row = result.rows[i];
              const missing = edit && NEEDS_REASON.includes(s.kind) && s.reason.trim() === '';
              const sign = s.kind === 'add-pct' ? 1 : -1; // the box holds a positive figure for deductions
              return [
                <tr key={s.id}>
                  <td className={td}>
                    {edit ? (
                      <input aria-label={`Label for step ${i + 1}`} className={cellInput} value={s.label}
                        onChange={(e) => emit(replaceAt(chain, i, { ...s, label: e.target.value }))} />
                    ) : printedLabel(s)}
                    {edit && <div className="mt-1">{params(s, i)}</div>}
                  </td>
                  <td className={td}>
                    {edit ? (
                      <>
                        <input aria-label={`Reason for ${s.label}`} className={cellInput} value={s.reason}
                          onChange={(e) => emit(replaceAt(chain, i, { ...s, reason: e.target.value }))} />
                        {missing && <span className={reasonNeeded}>Reason needed</span>}
                      </>
                    ) : s.reason}
                  </td>
                  <td className={`${td} ${moneyCls}`}>
                    {edit ? (
                      <div className="flex items-start justify-end gap-1">
                        {sign < 0 && <span className="flex min-h-9 items-center">−</span>}
                        <TypedFigure label={`Figure for ${s.label.trim() || `step ${i + 1}`}`} edit calc={sign * row.calc}
                          typed={s.override == null ? null : Math.abs(s.override)}
                          onType={(n) => emit(replaceAt(chain, i, { ...s, override: n == null ? null : Math.abs(n) }))} />
                      </div>
                    ) : formatRupees(row.amount)}
                  </td>
                  {edit && (
                    <td className={td}>
                      <div className="flex">
                        <IconButton label={`Move ${s.label} up`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={14} /></IconButton>
                        <IconButton label={`Move ${s.label} down`} disabled={i === chain.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={14} /></IconButton>
                        <IconButton label={`Remove ${s.label}`} onClick={() => emit(removeAt(chain, i), s.id === grossAfterStepId ? null : grossAfterStepId)}><Trash2 size={14} /></IconButton>
                      </div>
                    </td>
                  )}
                </tr>,
                markerFound && s.id === grossAfterStepId ? grossRow : null,
              ];
            })}
            <tr
              data-testid="net-row"
              data-negative={result.negative ? 'true' : undefined}
              className={`font-bold ${result.negative ? 'text-[var(--color-status-danger)]' : ''}`}
            >
              <td className={td} colSpan={2}>
                <Label k="chain.net" name="Net Assessed Loss label" fallback="Net Assessed Loss" labels={labels} edit={edit} onChange={onLabels} />{result.negative ? ' (negative: check deductions)' : ''}
              </td>
              <td className={`${td} ${moneyCls}`}>
                <TypedFigure label="Net Assessed Loss" typed={totals?.net} calc={result.netCalc} edit={edit} onType={typeTotal('net')} />
              </td>
              {edit && <td className={td} />}
            </tr>
          </tbody>
        </table>
      </div>
      {edit && (
        <label className="mt-2 flex items-center gap-2 text-xs">
          <Plus size={14} aria-hidden />
          <select aria-label="Add step" className={`${cellInput} w-auto`} value=""
            onChange={(e) => e.target.value && emit([...chain, newStep(e.target.value as ChainStep['kind'])])}>
            <option value="">Add step...</option>
            <option value="deduct-amount">Deduction (amount)</option>
            <option value="deduct-pct">Deduction (percent)</option>
            <option value="add-pct">Addition (percent)</option>
            <option value="excess">Excess</option>
          </select>
        </label>
      )}
    </div>
  );
}
