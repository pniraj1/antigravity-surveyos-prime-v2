import { Plus, Trash2 } from 'lucide-react';
import type { LineItem } from '@/types/non-motor';
import { formatRupees, lineAmount } from '@/lib/non-motor/money-chain';
import { IconButton, NumInput, TextButton, cellInput, moneyCls, removeAt, replaceAt, td, th } from './ui';

interface Props {
  lines: LineItem[];
  edit: boolean;
  onChange: (lines: LineItem[]) => void;
}

const fmtNum = (n: number, max: number): string => n.toLocaleString('en-IN', { maximumFractionDigits: max });

const blankLine = (): LineItem => ({
  id: crypto.randomUUID(), particulars: '', uom: '',
  claimedQty: 0, claimedRate: 0, claimedAmount: null,
  assessedQty: 0, assessedRate: 0, assessedAmount: null, remarks: '',
});

export function LineItemsTable({ lines, edit, onChange }: Props) {
  const claimedOf = (l: LineItem) => lineAmount(l.claimedQty, l.claimedRate, l.claimedAmount);
  const assessedOf = (l: LineItem) => lineAmount(l.assessedQty, l.assessedRate, l.assessedAmount);
  const claimedSum = lines.reduce((t, l) => t + claimedOf(l), 0);
  const assessedSum = lines.reduce((t, l) => t + assessedOf(l), 0);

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

  const amount = (l: LineItem, i: number, key: 'claimedAmount' | 'assessedAmount', computed: number, label: string) =>
    edit ? (
      <NumInput label={`${label} ${i + 1}`} value={l[key]} placeholder={formatRupees(computed)}
        onValue={(n) => onChange(replaceAt(lines, i, { ...l, [key]: n }))} />
    ) : (
      formatRupees(computed)
    );

  return (
    <div className="my-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={th}>Particulars</th>
              <th rowSpan={2} className={th}>UOM</th>
              <th colSpan={3} className={`${th} text-center`}>Claimed</th>
              <th colSpan={3} className={`${th} text-center`}>Assessed</th>
              <th rowSpan={2} className={th}>Remarks</th>
              {edit && <th rowSpan={2} className={th}><span className="sr-only">Remove</span></th>}
            </tr>
            <tr>
              {['Qty', 'Rate', 'Amount (₹)', 'Qty', 'Rate', 'Amount (₹)'].map((h, k) => (
                <th key={k} className={`${th} text-right`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id}>
                <td className={td}>{text(l, i, 'particulars', 'Particulars')}</td>
                <td className={td}>{text(l, i, 'uom', 'UOM')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'claimedQty', 'Claimed qty')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'claimedRate', 'Claimed rate')}</td>
                <td className={`${td} ${moneyCls}`}>{amount(l, i, 'claimedAmount', claimedOf(l), 'Claimed amount')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'assessedQty', 'Assessed qty')}</td>
                <td className={`${td} ${moneyCls}`}>{num(l, i, 'assessedRate', 'Assessed rate')}</td>
                <td className={`${td} ${moneyCls}`}>{amount(l, i, 'assessedAmount', assessedOf(l), 'Assessed amount')}</td>
                <td className={td}>{text(l, i, 'remarks', 'Remarks')}</td>
                {edit && (
                  <td className={td}>
                    <IconButton label={`Remove line ${i + 1}`} onClick={() => onChange(removeAt(lines, i))}><Trash2 size={14} /></IconButton>
                  </td>
                )}
              </tr>
            ))}
            <tr className="bg-[var(--color-neutral-100)] font-semibold">
              <td className={td} colSpan={4}>Total</td>
              <td className={`${td} ${moneyCls}`}>{formatRupees(claimedSum)}</td>
              <td className={td} colSpan={2} />
              <td className={`${td} ${moneyCls}`}>{formatRupees(assessedSum)}</td>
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
