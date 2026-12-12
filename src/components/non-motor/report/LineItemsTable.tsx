import { Plus, Trash2 } from 'lucide-react';
import type { LineItem, TotalOverrides } from '@/types/non-motor';
import { computeChain } from '@/lib/non-motor/money-chain';
import { IconButton, Label, NumInput, TextButton, TypedFigure, cellInput, moneyCls, removeAt, replaceAt, td, th } from './ui';

interface Props {
  lines: LineItem[];
  totals: TotalOverrides | undefined;
  labels?: Record<string, string>;
  edit: boolean;
  onChange: (lines: LineItem[]) => void;
  onTotals: (totals: TotalOverrides) => void;
  onLabels?: (labels: Record<string, string>) => void;
}

const fmtNum = (n: number, max: number): string => n.toLocaleString('en-IN', { maximumFractionDigits: max });

const blankLine = (): LineItem => ({
  id: crypto.randomUUID(), particulars: '', uom: '',
  claimedQty: 0, claimedRate: 0, claimedAmount: null,
  assessedQty: 0, assessedRate: 0, assessedAmount: null, remarks: '',
});

const SUB_COLS: [string, string, string][] = [
  ['items.qty', 'Qty heading', 'Qty'],
  ['items.rate', 'Rate heading', 'Rate'],
  ['items.amount', 'Amount heading', 'Amount (₹)'],
];

export function LineItemsTable({ lines, totals, labels, edit, onChange, onTotals, onLabels }: Props) {
  const sums = computeChain(lines, [], null, { sumInsured: 0, totals });

  const text = (l: LineItem, i: number, key: 'particulars' | 'uom' | 'remarks', label: string) =>
    edit ? (
      <input aria-label={`${label} ${i + 1}`} className={cellInput} value={l[key]}
        onChange={(e) => onChange(replaceAt(lines, i, { ...l, [key]: e.target.value }))} />
    ) : (
      <span className="whitespace-pre-wrap">{l[key]}</span>
    );

  const num = (l: LineItem, i: number, key: 'claimedQty' | 'claimedRate' | 'assessedQty' | 'assessedRate', label: string) =>
    edit ? (
      <NumInput label={`${label} ${i + 1}`} value={l[key]} onValue={(n) => onChange(replaceAt(lines, i, { ...l, [key]: n ?? 0 }))} />
    ) : (
      fmtNum(l[key], key.endsWith('Qty') ? 3 : 2)
    );

  const amount = (l: LineItem, i: number, key: 'claimedAmount' | 'assessedAmount', calc: number, label: string) => (
    <TypedFigure label={`${label} ${i + 1}`} typed={l[key]} calc={calc} edit={edit}
      onType={(n) => onChange(replaceAt(lines, i, { ...l, [key]: n }))} />
  );

  const total = (key: 'claimed' | 'assessed', calc: number, label: string) => (
    <TypedFigure label={label} typed={totals?.[key]} calc={calc} edit={edit} onType={(n) => onTotals({ ...totals, [key]: n })} />
  );

  return (
    <div className="my-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={th}><Label k="items.particulars" name="Particulars heading" fallback="Particulars" labels={labels} edit={edit} onChange={onLabels} /></th>
              <th rowSpan={2} className={th}><Label k="items.uom" name="UOM heading" fallback="UOM" labels={labels} edit={edit} onChange={onLabels} /></th>
              <th colSpan={3} className={`${th} text-center`}><Label k="items.claimed" name="Claimed heading" fallback="Claimed" labels={labels} edit={edit} onChange={onLabels} className="text-center" /></th>
              <th colSpan={3} className={`${th} text-center`}><Label k="items.assessed" name="Assessed heading" fallback="Assessed" labels={labels} edit={edit} onChange={onLabels} className="text-center" /></th>
              <th rowSpan={2} className={th}><Label k="items.remarks" name="Remarks heading" fallback="Remarks" labels={labels} edit={edit} onChange={onLabels} /></th>
              {edit && <th rowSpan={2} className={th}><span className="sr-only">Remove</span></th>}
            </tr>
            <tr>
              {[0, 1].flatMap((g) =>
                SUB_COLS.map(([k, name, fallback]) => (
                  <th key={`${g}-${k}`} className={`${th} text-right`}>
                    <Label k={k} name={name} fallback={fallback} labels={labels} edit={edit} onChange={onLabels} className="text-right" />
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id}>
                <td className={td}>{text(l, i, 'particulars', 'Particulars')}</td>
                <td className={td}>{text(l, i, 'uom', 'UOM')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'claimedQty', 'Claimed qty')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'claimedRate', 'Claimed rate')}</td>
                <td className={`${td} ${moneyCls}`}>{amount(l, i, 'claimedAmount', l.claimedQty * l.claimedRate, 'Claimed amount')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'assessedQty', 'Assessed qty')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'assessedRate', 'Assessed rate')}</td>
                <td className={`${td} ${moneyCls}`}>{amount(l, i, 'assessedAmount', l.assessedQty * l.assessedRate, 'Assessed amount')}</td>
                <td className={td}>{text(l, i, 'remarks', 'Remarks')}</td>
                {edit && (
                  <td className={td}>
                    <IconButton label={`Remove line ${i + 1}`} onClick={() => onChange(removeAt(lines, i))}><Trash2 size={14} /></IconButton>
                  </td>
                )}
              </tr>
            ))}
            <tr className="bg-[var(--color-neutral-100)] font-semibold">
              <td className={td} colSpan={4}><Label k="items.total" name="Items total label" fallback="Total" labels={labels} edit={edit} onChange={onLabels} /></td>
              <td className={`${td} ${moneyCls}`}>{total('claimed', sums.claimedLinesCalc, 'Claimed total')}</td>
              <td className={td} colSpan={2} />
              <td className={`${td} ${moneyCls}`}>{total('assessed', sums.assessedLinesCalc, 'Assessed total')}</td>
              <td className={td} colSpan={edit ? 2 : 1} />
            </tr>
          </tbody>
        </table>
      </div>
      {edit && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <TextButton onClick={() => onChange([...lines, blankLine()])}><Plus size={14} />Add line</TextButton>
          <span className="text-xs text-[var(--color-neutral-600)]">Amount is qty x rate unless you type an amount.</span>
        </div>
      )}
    </div>
  );
}
