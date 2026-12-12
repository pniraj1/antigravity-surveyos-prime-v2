import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { NonMotorClaim, FeeBillInput, FeeExtraLine } from '@/types/non-motor';
import type { BillTo } from '@/types/invoice';
import type { SurveyorProfile } from '@/types/vehicle';
import type { InvoiceDoc } from '@/types/invoice';
import { getSigBlock, getSurveyorHeader, numberToWords } from '@/lib/reports/report-utils';
import { GIPSA_FALLBACK_SCHEDULE, buildFeeBill, computeGipsaFee } from '@/lib/non-motor/fee-bill';
import { gstinLooksValid } from '@/lib/invoices/invoice-rules';
import { usesInvoiceSeries } from '@/lib/rights/rights';
import { computeChain, formatRupees } from '@/lib/non-motor/money-chain';
import { IconButton, NumInput, TextButton, cellInput, moneyCls, removeAt, replaceAt } from './report/ui';

// Pure: props only. Printed by renderToStaticMarkup with mode="print" (rule R12).
export interface FeeBillPageProps {
  claim: NonMotorClaim;
  profile: SurveyorProfile;
  mode: 'edit' | 'print';
  onChange?: (claim: NonMotorClaim) => void;
  invoice?: InvoiceDoc | null;
  onBillTo?: (b: BillTo) => void;
  /** Shown in the Invoice No cell (edit mode) while the claim has no invoice yet. */
  assignSlot?: ReactNode;
  /** Called when a filled extra-charge row is left, so the app can remember name + amount. */
  onSaveCharge?: (c: FeeExtraLine) => void;
}

// ISO YYYY-MM-DD -> DD/MM/YYYY; anything else prints as typed.
const dmy = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10).split('-').reverse().join('/') : v);

type NumField = Exclude<keyof FeeBillInput, 'gst' | 'feeOverride' | 'extras' | 'deductions' | 'note' | 'billDate' | 'overrides'>;
type OverrideKey = keyof NonNullable<FeeBillInput['overrides']>;

export function FeeBillPage({ claim, profile, mode, onChange, invoice, onBillTo, assignSlot, onSaveCharge }: FeeBillPageProps) {
  const edit = mode === 'edit';
  const setFee = (patch: Partial<FeeBillInput>) => onChange?.({ ...claim, fee: { ...claim.fee, ...patch } });
  const schedule = profile.nonMotorFeeSchedule ?? GIPSA_FALLBACK_SCHEDULE;
  const gross = computeChain(claim.lineItems, claim.chain, claim.grossAfterStepId, { sumInsured: claim.sumInsured, totals: claim.totalOverrides }).grossAssessed;
  const bill = buildFeeBill(claim.department, gross, claim.fee, schedule);
  const marine = claim.department === 'marine';

  const head = (key: string) => claim.header.find((f) => f.key === key)?.value || '';
  const billTo = claim.billTo ?? { office: '', address: '', gstin: '' };
  const insured = head('insured') || claim.insuredName;
  const basis = marine
    ? `${claim.fee.visits} visits × ₹${formatRupees(schedule.marinePerVisit)} per visit`
    : `₹${formatRupees(gross)}`;
  // Off the invoice series, the Bill Ref doubles as the invoice number.
  const numbered = !!invoice || usesInvoiceSeries(profile);
  const overrides = claim.fee.overrides ?? {};
  // Blank removes the key: Firestore rejects undefined.
  const setOverride = (key: OverrideKey, v: string) => {
    const next = { ...overrides };
    if (v.trim()) next[key] = v; else delete next[key];
    setFee({ overrides: next });
  };
  const setBillDate = (v: string) => {
    const next = { ...claim.fee };
    if (v) next.billDate = v; else delete next.billDate;
    onChange?.({ ...claim, fee: next });
  };
  // A bill-only correction: the report's value shows as the placeholder until something is typed.
  const corrected = (label: string, key: OverrideKey, reported: string, fmt = (v: string) => v) =>
    edit
      ? <input aria-label={label} placeholder={fmt(reported)} className={cellInput} value={overrides[key] ?? ''} onChange={(e) => setOverride(key, e.target.value)} />
      : fmt(overrides[key] || reported) || '—';
  // The bill's own number is the report's Our Ref, so typing here changes both.
  const ourRef = (label: string) =>
    edit ? (
      <>
        <input aria-label={label} className={cellInput} value={claim.ourRef} onChange={(e) => onChange?.({ ...claim, ourRef: e.target.value })} />
        {!numbered && !claim.ourRef.trim() && <p className="text-xs text-[var(--color-status-warning)]">Add your number</p>}
      </>
    ) : claim.ourRef.trim() || '—';
  const billDate = claim.fee.billDate || claim.reportDate;
  // Pairs read across: left label/value, right label/value.
  const meta: [string, ReactNode][] = [
    ...(numbered
      ? [
          ['Invoice No', invoice?.number ?? (edit && assignSlot ? assignSlot : 'DRAFT')],
          ['Date of Issue', invoice ? dmy(invoice.date) : '—'],
        ]
      : [
          ['Bill / Invoice No', ourRef('Bill / Invoice No')],
          ['Date', edit
            ? <input aria-label="Date" type="date" className={cellInput} value={billDate} onChange={(e) => setBillDate(e.target.value)} />
            : dmy(billDate) || '—'],
        ]) as [string, ReactNode][],
    ['Claim No', corrected('Claim No', 'claimNo', head('claimNo'))],
    ['Policy No', corrected('Policy No', 'policyNo', head('certificatePolicyNo'))],
    ['Date of Loss', corrected('Date of Loss', 'dateOfLoss', head('dateOfLoss'), dmy)],
    ['Date of Survey', corrected('Date of Survey', 'surveyDate', head('datePlaceOfSurvey'), dmy)],
    ...(numbered ? [['Bill Ref', ourRef('Bill Ref')] as [string, ReactNode]] : []),
    [marine ? 'Basis' : 'Gross assessed loss', basis],
  ];
  const bank: [string, string | undefined][] = [
    ['Bank', profile.bankName || '—'],
    ['A/c No.', profile.bankAccount || '—'],
    ['IFSC', profile.bankIFSC || '—'],
    ['Branch', profile.bankBranch],
    ['MICR', profile.bankMICR],
    ['GST No.', profile.gstNumber],
    ['PAN', profile.panNumber || '—'],
  ];
  const extras = claim.fee.extras ?? [];
  const deductions = claim.fee.deductions ?? [];
  const saved = profile.savedFeeCharges ?? [];
  const setBillTo = (k: keyof BillTo, v: string) => onBillTo?.({ ...billTo, [k]: v });
  const gstinBad = !!billTo.gstin.trim() && !gstinLooksValid(billTo.gstin);
  const fee = claim.fee;
  const computedFee = marine ? schedule.marinePerVisit * fee.visits : computeGipsaFee(gross, schedule);
  const num = (label: string, field: NumField) => (
    <span className="mx-1 inline-block w-20 align-middle">
      <NumInput label={label} value={fee[field]} onValue={(n) => setFee({ [field]: n ?? 0 })} />
    </span>
  );
  const setExtra = (list: 'extras' | 'deductions', i: number, patch: Partial<FeeExtraLine>) => {
    const rows = list === 'extras' ? extras : deductions;
    setFee({ [list]: replaceAt(rows, i, { ...rows[i], ...patch }) });
  };
  const pickLabel = (i: number, label: string) => {
    const hit = saved.find((c) => c.label.toLowerCase() === label.trim().toLowerCase());
    setExtra('extras', i, hit && !extras[i].amount ? { label, amount: hit.amount } : { label });
  };
  const saveRow = (r: FeeExtraLine) => { if (r.label.trim() && r.amount) onSaveCharge?.({ label: r.label.trim(), amount: r.amount }); };
  const money = (n: number) => formatRupees(Math.round(n));
  const stdRows: { key: string; left: ReactNode; amount: number }[] = [
    { key: 'prof', amount: bill.lines[0].amount, left: (
      <>Professional fees{marine && ` (${fee.visits} visits × ₹${formatRupees(schedule.marinePerVisit)})`}
        <span className="ml-2 inline-block w-28 align-middle">
          <NumInput label="Fee override" value={fee.feeOverride} placeholder={`Computed ${money(computedFee)}`} onValue={(n) => setFee({ feeOverride: n })} />
        </span></>) },
    { key: 'conv', amount: fee.visits * fee.conveyancePerVisit, left: <>Local conveyance ({num('Visits', 'visits')} visits × ₹{num('Conveyance per visit', 'conveyancePerVisit')})</> },
    { key: 'trav', amount: fee.travelKm * fee.travelRatePerKm, left: <>Outstation travel ({num('Outstation km', 'travelKm')} km @ ₹{num('Rate per km', 'travelRatePerKm')})</> },
    { key: 'da', amount: fee.daDays * fee.daPerDay, left: <>Daily allowance ({num('Allowance days', 'daDays')} days @ ₹{num('Allowance per day', 'daPerDay')})</> },
    { key: 'photo', amount: fee.photos * fee.photoRate, left: <>Photographs ({num('Photographs', 'photos')} nos. @ ₹{num('Rate per photograph', 'photoRate')})</> },
    { key: 'misc', amount: fee.misc, left: <>Misc. charges ₹{num('Misc. charges', 'misc')}</> },
  ];
  const billToLines = [billTo.office, ...billTo.address.split(/\r?\n/)].filter((l) => l.trim());

  return (
    <div className={edit ? 'bg-[var(--color-neutral-100)] p-0 md:p-6' : ''}>
      <article
        className={`nm-report mx-auto w-full bg-white text-[var(--color-neutral-900)] ${
          edit ? 'p-4 md:min-h-[297mm] md:max-w-[210mm] md:p-[15mm] md:shadow-lg' : ''
        }`}
      >
        <div dangerouslySetInnerHTML={{ __html: getSurveyorHeader(profile) }} />

        <div className="my-4 border-y-2 border-[var(--color-neutral-900)] py-2 text-center">
          <h1 className="text-base font-bold uppercase tracking-wide">Professional Fee Bill Cum Advance Receipt</h1>
          <p className="text-xs text-[var(--color-neutral-600)]">
            SAC 997162{numbered && !invoice && ' '}{numbered && !invoice && <span className="ml-2 rounded border border-[var(--color-neutral-400)] px-1.5 font-semibold tracking-widest">DRAFT</span>}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded border border-[var(--color-neutral-400)] p-3">
            <p className={LABEL}>Invoice To</p>
            {edit ? (
              <div className="space-y-1.5">
                <input aria-label="Office" placeholder="Office, e.g. IFFCO Tokio, Vadodara" className={cellInput} value={billTo.office} onChange={(e) => setBillTo('office', e.target.value)} />
                <textarea aria-label="Address" placeholder="Office address" rows={2} className={cellInput} value={billTo.address} onChange={(e) => setBillTo('address', e.target.value)} />
                <input aria-label="GSTIN" placeholder="GSTIN (15 characters)" aria-invalid={gstinBad} className={`${cellInput} font-mono uppercase`} value={billTo.gstin} onChange={(e) => setBillTo('gstin', e.target.value)} />
                {gstinBad && <p className="text-xs text-[var(--color-status-warning)]">This GSTIN doesn&apos;t look right</p>}
              </div>
            ) : (
              <>
                {billToLines.map((l, i) => <p key={i} className={i === 0 ? 'font-semibold' : ''}>{l}</p>)}
                {billTo.gstin && <p className="mt-1">GST – {billTo.gstin}</p>}
              </>
            )}
          </div>
          <div className="rounded border border-[var(--color-neutral-400)] p-3">
            <p className={LABEL}>Insured</p>
            {edit ? corrected('Insured name', 'insured', insured) : <p className="font-semibold">{overrides.insured || insured}</p>}
            {edit
              ? <input aria-label="Insured contact person" placeholder="Contact person" className={`${cellInput} mt-1`}
                  value={claim.insuredContact ?? ''} onChange={(e) => onChange?.({ ...claim, insuredContact: e.target.value })} />
              : claim.insuredContact && <p>Contact Person: {claim.insuredContact}</p>}
          </div>
        </div>

        <dl className="mb-4 grid grid-cols-2 rounded border border-[var(--color-neutral-400)] text-sm">
          {meta.map(([k, v], i) => (
            <div key={k} className={`flex gap-2 px-3 py-1.5 ${edit ? 'min-w-0 flex-col md:flex-row md:items-center ' : ''}${i % 2 ? 'border-l border-[var(--color-neutral-400)]' : ''} ${i > 1 ? 'border-t border-[var(--color-neutral-200)]' : ''}`}>
              <dt className="w-32 shrink-0 text-xs text-[var(--color-neutral-600)]">{k}</dt>
              <dd className={edit ? 'min-w-0 flex-1 font-medium' : 'font-medium'} data-testid={k === 'Gross assessed loss' ? 'gross' : undefined}>{v}</dd>
            </div>
          ))}
        </dl>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-[var(--color-neutral-900)]">
              <th className="px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide">Particulars</th>
              <th className="px-2 py-1.5 text-right text-xs font-semibold uppercase tracking-wide">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {edit ? (
              <>
                {stdRows.map((r) => (
                  <tr key={r.key} className="border-b border-[var(--color-neutral-200)]">
                    <td className={CELL}>{r.left}</td><td className={`${CELL} ${moneyCls}`}>{money(r.amount)}</td>
                  </tr>
                ))}
                {extras.map((x, i) => (
                  <tr key={`x${i}`} className="border-b border-[var(--color-neutral-200)]" onBlur={() => saveRow(x)}>
                    <td className={CELL}>
                      <input aria-label="Charge name" list="fee-saved-charges" placeholder="Charge name" className={cellInput} value={x.label} onChange={(e) => pickLabel(i, e.target.value)} />
                    </td>
                    <td className={CELL}>
                      <div className="flex items-center gap-1">
                        <NumInput label="Charge amount" value={x.amount || null} onValue={(n) => setExtra('extras', i, { amount: n ?? 0 })} />
                        <IconButton label="Remove charge" onClick={() => setFee({ extras: removeAt(extras, i) })}><X size={14} aria-hidden /></IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
                <tr><td className={CELL} colSpan={2}>
                  <datalist id="fee-saved-charges">{saved.map((c) => <option key={c.label} value={c.label} />)}</datalist>
                  <TextButton onClick={() => setFee({ extras: [...extras, { label: '', amount: 0 }] })}>+ Add charge</TextButton>
                </td></tr>
                {deductions.map((x, i) => (
                  <tr key={`d${i}`} className="border-b border-[var(--color-neutral-200)]">
                    <td className={CELL}>
                      <div className="flex items-center gap-2">
                        Less:
                        <input aria-label="Deduction name" placeholder="Deduction name" className={cellInput} value={x.label} onChange={(e) => setExtra('deductions', i, { label: e.target.value })} />
                      </div>
                    </td>
                    <td className={CELL}>
                      <div className="flex items-center gap-1">
                        <NumInput label="Deduction amount" value={x.amount || null} onValue={(n) => setExtra('deductions', i, { amount: n ?? 0 })} />
                        <IconButton label="Remove deduction" onClick={() => setFee({ deductions: removeAt(deductions, i) })}><X size={14} aria-hidden /></IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
                <tr><td className={CELL} colSpan={2}>
                  <TextButton onClick={() => setFee({ deductions: [...deductions, { label: '', amount: 0 }] })}>+ Add deduction</TextButton>
                </td></tr>
              </>
            ) : (
              <>
                {bill.lines.map((l, i) => (
                  <tr key={i} className="border-b border-[var(--color-neutral-200)]">
                    <td className={CELL}>{l.label}</td><td className={`${CELL} ${moneyCls}`}>{formatRupees(l.amount)}</td>
                  </tr>
                ))}
                {bill.deductionLines.map((l, i) => (
                  <tr key={`d${i}`} className="border-b border-[var(--color-neutral-200)]">
                    <td className={CELL}>Less: {l.label}</td><td className={`${CELL} ${moneyCls}`}>− {formatRupees(l.amount)}</td>
                  </tr>
                ))}
              </>
            )}
            <tr className="border-b border-[var(--color-neutral-400)] font-semibold">
              <td className={CELL}>Sub total</td><td className={`${CELL} ${moneyCls}`}>{formatRupees(bill.subTotal)}</td>
            </tr>
            {edit && (
              <tr className="border-b border-[var(--color-neutral-200)]">
                <td className={CELL}>Tax</td>
                <td className={CELL}>
                  <select aria-label="GST type" className={cellInput} value={fee.gst}
                    onChange={(e) => setFee({ gst: e.target.value as FeeBillInput['gst'] })}>
                    <option value="igst">IGST 18%</option>
                    <option value="cgst-sgst">CGST 9% + SGST 9%</option>
                    <option value="none">No GST</option>
                  </select>
                </td>
              </tr>
            )}
            {bill.taxLines.map((l) => (
              <tr key={l.label} className="border-b border-[var(--color-neutral-200)]">
                <td className={CELL}>{l.label}</td><td className={`${CELL} ${moneyCls}`}>{formatRupees(l.amount)}</td>
              </tr>
            ))}
            <tr className="border-y-2 border-[var(--color-neutral-900)] bg-[var(--color-neutral-100)] text-base font-bold" data-testid="fee-total">
              <td className="px-2 py-2">Total</td><td className={`px-2 py-2 ${moneyCls}`}>₹ {formatRupees(bill.total)}</td>
            </tr>
          </tbody>
        </table>

        <p className="mt-2 text-xs italic">RUPEES {numberToWords(bill.total)} ONLY</p>

        {edit
          ? <textarea aria-label="Note" placeholder="Note (optional)" rows={2} className={`${cellInput} mt-2`}
              value={fee.note ?? ''} onChange={(e) => setFee({ note: e.target.value })} />
          : fee.note?.trim() && <p className="mt-2 whitespace-pre-line text-xs">Note: {fee.note.trim()}</p>}

        <div className="mt-4 rounded border border-[var(--color-neutral-400)] p-3 text-xs">
          <p className={LABEL}>Payment Details</p>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5 md:grid-cols-3">
            {bank.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex gap-1.5">
                <dt className="text-[var(--color-neutral-600)]">{k}:</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div dangerouslySetInnerHTML={{ __html: getSigBlock(profile) }} />
      </article>
    </div>
  );
}

const LABEL = 'mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-neutral-600)]';
const CELL = 'px-2 py-1.5 align-top';
