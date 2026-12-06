import type { NonMotorClaim, FeeBillInput } from '@/types/non-motor';
import type { SurveyorProfile } from '@/types/vehicle';
import type { InvoiceDoc } from '@/types/invoice';
import { getSigBlock, getSurveyorHeader, numberToWords } from '@/lib/reports/report-utils';
import { GIPSA_FALLBACK_SCHEDULE, buildFeeBill } from '@/lib/non-motor/fee-bill';
import { computeChain, formatRupees } from '@/lib/non-motor/money-chain';
import { NumInput, cellInput, moneyCls, td, th } from './report/ui';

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

type NumField = Exclude<keyof FeeBillInput, 'gst' | 'feeOverride' | 'visits'>;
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
  const meta: [string, string][] = [
    ['Invoice No', invoice?.number ?? 'DRAFT'],
    ['Date of Issue', invoice ? dmy(invoice.date) : ''],
    ['Bill Ref', claim.ourRef],
    ['Date of Loss', headDate('dateOfLoss')],
    ['Date of Survey', headDate('datePlaceOfSurvey')],
    ['Claim No', head('claimNo') || '—'],
    ['Policy No', head('certificatePolicyNo') || '—'],
  ];

  return (
    <div className={edit ? 'bg-[var(--color-neutral-100)] p-0 md:p-6' : ''}>
      <article
        className={`mx-auto w-full bg-white text-[var(--color-neutral-900)] ${
          edit ? 'p-4 md:min-h-[297mm] md:max-w-[210mm] md:p-[15mm] md:shadow-lg' : ''
        }`}
      >
        <div dangerouslySetInnerHTML={{ __html: getSurveyorHeader(profile) }} />
        <h1 className="my-3 text-center text-base font-bold uppercase">Professional Fee Bill Cum Advance Receipt</h1>
        <p className="mb-2 text-center text-xs">SAC 997162</p>

        <div className="mb-3 grid grid-cols-2 gap-4 text-sm">
          <div>
            <strong>Invoice To</strong>
            {[billTo.office, ...billTo.address.split(/\r?\n/)].filter((l) => l.trim()).map((l, i) => <p key={i}>{l}</p>)}
            {billTo.gstin && <p>GST – {billTo.gstin}</p>}
          </div>
          <div>
            <strong>Insured</strong>
            <p>{insured}</p>
            {!edit && claim.insuredContact && <p>Contact Person: {claim.insuredContact}</p>}
            {edit && (
              <input aria-label="Insured contact person" placeholder="Contact person" className={cellInput}
                value={claim.insuredContact ?? ''} onChange={(e) => onChange?.({ ...claim, insuredContact: e.target.value })} />
            )}
          </div>
        </div>

        <table className="w-full border-collapse text-sm">
          <tbody>
            {meta.map(([k, v]) => (
              <tr key={k}>
                <th scope="row" className={`${th} w-1/4`}>{k}</th>
                <td className={td}>{v}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className={th}>{marine ? 'Basis' : 'Gross assessed loss'}</th>
              <td className={td}>
                {marine ? (
                  <span className="flex flex-wrap items-center gap-2">
                    {edit ? (
                      <span className="w-20">
                        <NumInput label="Visits" value={claim.fee.visits} onValue={(n) => setFee({ visits: n ?? 0 })} />
                      </span>
                    ) : claim.fee.visits}
                    <span>visits × ₹{formatRupees(schedule.marinePerVisit)} per visit</span>
                  </span>
                ) : (
                  <span data-testid="gross">₹{formatRupees(gross)}</span>
                )}
              </td>
            </tr>
          </tbody>
        </table>

        {edit && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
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
          </div>
        )}

        <table className="mt-4 w-full border-collapse">
          <thead>
            <tr><th className={th}>Particulars</th><th className={`${th} text-right`}>Amount (₹)</th></tr>
          </thead>
          <tbody>
            {bill.lines.map((l) => (
              <tr key={l.label}><td className={td}>{l.label}</td><td className={`${td} ${moneyCls}`}>{formatRupees(l.amount)}</td></tr>
            ))}
            <tr className="font-semibold">
              <td className={td}>Sub total</td><td className={`${td} ${moneyCls}`}>{formatRupees(bill.subTotal)}</td>
            </tr>
            {bill.taxLines.map((l) => (
              <tr key={l.label}><td className={td}>{l.label}</td><td className={`${td} ${moneyCls}`}>{formatRupees(l.amount)}</td></tr>
            ))}
            <tr className="font-bold" data-testid="fee-total">
              <td className={td}>Total</td><td className={`${td} ${moneyCls}`}>{formatRupees(bill.total)}</td>
            </tr>
          </tbody>
        </table>

        <p className="mt-2 text-xs italic">RUPEES {numberToWords(bill.total)} ONLY</p>

        <div className="mt-3 text-xs leading-6">
          <strong>Payment Details:</strong><br />
          Bank: {profile.bankName || '—'} | A/c: {profile.bankAccount || '—'} | IFSC: {profile.bankIFSC || '—'}{profile.bankBranch ? ` | Branch: ${profile.bankBranch}` : ''}{profile.bankMICR ? ` | MICR: ${profile.bankMICR}` : ''}<br />
          {profile.gstNumber ? `GST No.: ${profile.gstNumber} | ` : ''}PAN: {profile.panNumber || '—'}
        </div>

        <div dangerouslySetInnerHTML={{ __html: getSigBlock(profile) }} />
      </article>
    </div>
  );
}
