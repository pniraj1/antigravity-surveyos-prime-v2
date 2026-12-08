import type { NonMotorClaim, FeeBillInput } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';
import type { InvoiceDoc } from '@/types/invoice';
import { getSigBlock, getSurveyorHeader, numberToWords } from '@/lib/reports/report-utils';
import { GIPSA_FALLBACK_SCHEDULE, buildFeeBill } from '@/lib/non-motor/fee-bill';
import { computeChain, formatRupees } from '@/lib/non-motor/money-chain';
import { NumInput, cellInput, moneyCls } from './report/ui';

// Pure: props only. Printed by renderToStaticMarkup with mode="print" (rule R12).
export interface FeeBillPageProps {
  claim: NonMotorClaim;
  profile: SurveyorProfile;
  mode: 'edit' | 'print';
  onChange?: (claim: NonMotorClaim) => void;
  invoice?: InvoiceDoc | null;
}

// ISO YYYY-MM-DD -> DD/MM/YYYY; anything else prints as typed.
const dmy = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10).split('-').reverse().join('/') : v);

type NumField = Exclude<keyof FeeBillInput, 'gst' | 'feeOverride' | 'visits' | 'extras' | 'deductions' | 'note'>;
const INPUTS: { field: NumField; label: string }[] = [
  { field: 'conveyancePerVisit', label: 'Conveyance per visit' },
  { field: 'travelKm', label: 'Outstation km' },
  { field: 'travelRatePerKm', label: 'Rate per km' },
  { field: 'daDays', label: 'Allowance days' },
  { field: 'daPerDay', label: 'Allowance per day' },
  { field: 'photos', label: 'Photographs' },
  { field: 'photoRate', label: 'Rate per photograph' },
  { field: 'misc', label: 'Misc. charges' },
];

export function FeeBillPage({ claim, profile, mode, onChange, invoice }: FeeBillPageProps) {
  const edit = mode === 'edit';
  const setFee = (patch: Partial<FeeBillInput>) => onChange?.({ ...claim, fee: { ...claim.fee, ...patch } });
  const schedule = profile.nonMotorFeeSchedule ?? GIPSA_FALLBACK_SCHEDULE;
  const gross = computeChain(claim.lineItems, claim.chain, claim.grossAfterStepId, { sumInsured: claim.sumInsured }).grossAssessed;
  const bill = buildFeeBill(claim.department, gross, claim.fee, schedule);
  const marine = claim.department === 'marine';

  const head = (key: string) => claim.header.find((f) => f.key === key)?.value || '';
  const headDate = (key: string) => dmy(head(key)) || '—';
  const billTo = claim.billTo ?? { office: '', address: '', gstin: '' };
  const insured = head('insured') || claim.insuredName;
  const basis = marine
    ? `${claim.fee.visits} visits × ₹${formatRupees(schedule.marinePerVisit)} per visit`
    : `₹${formatRupees(gross)}`;
  // Pairs read across: left label/value, right label/value.
  const meta: [string, string][] = [
    ['Invoice No', invoice?.number ?? 'DRAFT'],
    ['Date of Issue', invoice ? dmy(invoice.date) : '—'],
    ['Claim No', head('claimNo') || '—'],
    ['Policy No', head('certificatePolicyNo') || '—'],
    ['Date of Loss', headDate('dateOfLoss')],
    ['Date of Survey', headDate('datePlaceOfSurvey')],
    ['Bill Ref', claim.ourRef || '—'],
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
  const billToLines = [billTo.office, ...billTo.address.split(/\r?\n/)].filter((l) => l.trim());

  return (
    <div className={edit ? 'bg-[var(--color-neutral-100)] p-0 md:p-6' : ''}>
      {edit && (
        <section aria-label="Bill details" className="mx-auto mb-4 w-full rounded-xl border border-border bg-card p-4 md:max-w-[210mm]">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-neutral-600)]">Bill details</p>
          <div className="grid grid-cols-2 gap-3 text-xs text-[var(--color-neutral-600)] md:grid-cols-4">
            {marine && (
              <label className="flex flex-col gap-1">
                Visits
                <NumInput label="Visits" value={claim.fee.visits} onValue={(n) => setFee({ visits: n ?? 0 })} />
              </label>
            )}
            {INPUTS.map(({ field, label }) => (
              <label key={field} className="flex flex-col gap-1">
                {label}
                <NumInput label={label} value={claim.fee[field]} onValue={(n) => setFee({ [field]: n ?? 0 })} />
              </label>
            ))}
            <label className="flex flex-col gap-1">
              Fee override
              <NumInput label="Fee override" value={claim.fee.feeOverride} placeholder="Computed"
                onValue={(n) => setFee({ feeOverride: n })} />
            </label>
            <label className="flex flex-col gap-1">
              GST
              <select aria-label="GST type" className={cellInput} value={claim.fee.gst}
                onChange={(e) => setFee({ gst: e.target.value as FeeBillInput['gst'] })}>
                <option value="igst">IGST 18%</option>
                <option value="cgst-sgst">CGST 9% + SGST 9%</option>
                <option value="none">No GST</option>
              </select>
            </label>
            <label className="col-span-2 flex flex-col gap-1">
              Insured contact person
              <input aria-label="Insured contact person" placeholder="Contact person" className={cellInput}
                value={claim.insuredContact ?? ''} onChange={(e) => onChange?.({ ...claim, insuredContact: e.target.value })} />
            </label>
          </div>
        </section>
      )}

      <article
        className={`mx-auto w-full bg-white text-[var(--color-neutral-900)] ${
          edit ? 'p-4 md:min-h-[297mm] md:max-w-[210mm] md:p-[15mm] md:shadow-lg' : ''
        }`}
      >
        <div dangerouslySetInnerHTML={{ __html: getSurveyorHeader(profile) }} />

        <div className="my-4 border-y-2 border-[var(--color-neutral-900)] py-2 text-center">
          <h1 className="text-base font-bold uppercase tracking-wide">Professional Fee Bill Cum Advance Receipt</h1>
          <p className="text-xs text-[var(--color-neutral-600)]">
            SAC 997162{!invoice && <span className="ml-2 rounded border border-[var(--color-neutral-400)] px-1.5 font-semibold tracking-widest">DRAFT</span>}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded border border-[var(--color-neutral-400)] p-3">
            <p className={LABEL}>Invoice To</p>
            {billToLines.map((l, i) => <p key={i} className={i === 0 ? 'font-semibold' : ''}>{l}</p>)}
            {billTo.gstin && <p className="mt-1">GST – {billTo.gstin}</p>}
            {edit && billToLines.length === 0 && <p className="text-xs text-[var(--color-neutral-600)]">Fill Invoice To in the panel above.</p>}
          </div>
          <div className="rounded border border-[var(--color-neutral-400)] p-3">
            <p className={LABEL}>Insured</p>
            <p className="font-semibold">{insured}</p>
            {claim.insuredContact && <p>Contact Person: {claim.insuredContact}</p>}
          </div>
        </div>

        <dl className="mb-4 grid grid-cols-2 rounded border border-[var(--color-neutral-400)] text-sm">
          {meta.map(([k, v], i) => (
            <div key={k} className={`flex gap-2 px-3 py-1.5 ${i % 2 ? 'border-l border-[var(--color-neutral-400)]' : ''} ${i > 1 ? 'border-t border-[var(--color-neutral-200)]' : ''}`}>
              <dt className="w-32 shrink-0 text-xs text-[var(--color-neutral-600)]">{k}</dt>
              <dd className="font-medium" data-testid={k === 'Gross assessed loss' ? 'gross' : undefined}>{v}</dd>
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
            {bill.lines.map((l) => (
              <tr key={l.label} className="border-b border-[var(--color-neutral-200)]">
                <td className={CELL}>{l.label}</td><td className={`${CELL} ${moneyCls}`}>{formatRupees(l.amount)}</td>
              </tr>
            ))}
            <tr className="border-b border-[var(--color-neutral-400)] font-semibold">
              <td className={CELL}>Sub total</td><td className={`${CELL} ${moneyCls}`}>{formatRupees(bill.subTotal)}</td>
            </tr>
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
