'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FileText, Printer } from 'lucide-react';
import { printReport } from '@/lib/non-motor/print-report';
import { printFeeBill } from '@/lib/non-motor/print-fee-bill';
import { downloadFeeBillWord, downloadReportWord } from '@/lib/non-motor/word-download';
import { useProfileStore } from '@/stores/profile-store';
import { useNonMotorClaim } from '@/hooks/useNonMotorClaim';
import { useClaimInvoices } from '@/hooks/useClaimInvoices';
import { useAuthStore } from '@/stores/auth-store';
import { useUIStore } from '@/stores/ui-store';
import { db } from '@/lib/firebase/config';
import { refreshInvoiceOnPrint } from '@/lib/invoices/repo';
import { suggestGstMode } from '@/lib/invoices/invoice-rules';
import { buildFeeBill, GIPSA_FALLBACK_SCHEDULE, nonMotorInvoiceAmounts, type FeeBill } from '@/lib/non-motor/fee-bill';
import { computeChain } from '@/lib/non-motor/money-chain';
import { AssignControl, InvoiceList, useInvoiceAssign } from '@/components/invoices/InvoicePanel';
import type { BillTo, InvoiceDoc } from '@/types/invoice';
import type { SurveyorProfile } from '@/types/vehicle';
import type { Department, FeeExtraLine, NonMotorClaim } from '@/types/non-motor';
import { ReportPage } from './report/ReportPage';
import { ClaimCheckPage } from './claim-check/ClaimCheckPage';
import { FeeBillPage } from './FeeBillPage';
import { useRights } from '@/hooks/useRights';

const STATUS_TEXT = { idle: '', saving: 'Saving...', saved: 'All changes saved', error: 'Could not save' } as const;

const OUTPUT_BUTTON = 'inline-flex items-center gap-1 rounded border border-[var(--color-neutral-200)] px-3 py-1 text-sm';

const EMPTY_BILL_TO: BillTo = { office: '', address: '', gstin: '' };

/** The fee bill with its invoice controls; mounted once the claim is loaded. */
function FeeView({ claimId, claim, profile, setClaim, invoice, onBillTo, billFor }: {
  claimId: string; claim: NonMotorClaim; profile: SurveyorProfile; setClaim: (c: NonMotorClaim) => void;
  invoice: InvoiceDoc | null; onBillTo: (c: NonMotorClaim, b: BillTo) => void; billFor: (c: NonMotorClaim) => FeeBill;
}) {
  const rights = useRights();
  const updateProfile = useProfileStore((s) => s.updateProfile);
  // The saved Invoice To can arrive after the surveyor has typed; apply it to the latest claim, not the first one.
  const latest = useRef(claim);
  latest.current = claim;
  const a = useInvoiceAssign({
    claimId, claimKind: 'nonMotor', claimLabel: claim.insuredName, insurer: claim.insurerName,
    billTo: claim.billTo ?? EMPTY_BILL_TO, onBillTo: (b) => onBillTo(latest.current, b),
    amounts: nonMotorInvoiceAmounts(billFor(claim), claim.fee.gst),
  });
  const invoicing = rights.modules.includes('invoicing');
  const saveCharge = (c: FeeExtraLine) => {
    const list = profile.savedFeeCharges ?? [];
    const same = (x: FeeExtraLine) => x.label.toLowerCase() === c.label.toLowerCase();
    if (list.some((x) => same(x) && x.amount === c.amount && x.label === c.label)) return;
    updateProfile({ savedFeeCharges: list.some(same) ? list.map((x) => (same(x) ? c : x)) : [...list, c] });
  };
  return (
    <>
      <FeeBillPage claim={claim} profile={profile} mode="edit" onChange={setClaim} invoice={invoice}
        onBillTo={(b) => onBillTo(claim, b)} onSaveCharge={saveCharge}
        assignSlot={invoicing ? <AssignControl a={a} /> : undefined} />
      {invoicing && <div className="mx-auto mt-4 w-full px-4 pb-6 md:max-w-[210mm] md:px-0"><InvoiceList a={a} /></div>}
    </>
  );
}

export function ClaimEditor({ uid, claimId, dept, backHref, backLabel }: {
  uid: string; claimId: string; dept: Department; backHref: string; backLabel: string;
}) {
  const viewParam = useSearchParams()?.get('view');
  // the sidebar's Report / Fee bill / Claim Check links set it; Claim Check is Marine only
  const { seesEarnings } = useRights();
  const profile = useProfileStore((s) => s.profile);
  const view = viewParam === 'fee' ? 'fee' : viewParam === 'check' && dept === 'marine' && profile.isAdmin === true ? 'check' : 'report';
  const { claim: loaded, loading, loadError, reload, setClaim, saveState, retry, isDirty, waitingForConnection } = useNonMotorClaim(uid, claimId);
  const setNonMotorDirty = useUIStore((s) => s.setNonMotorDirty);
  useEffect(() => { setNonMotorDirty(isDirty); }, [isDirty, setNonMotorDirty]);
  useEffect(() => () => setNonMotorDirty(false), [setNonMotorDirty]);
  const claim = loaded?.department === dept ? loaded : null; // a claim from another department is not found here
  const firmUid = useAuthStore((s) => s.activeWorkspaceUid);
  const email = useAuthStore((s) => s.user?.email) ?? '';
  const { live } = useClaimInvoices(claimId);

  const billFor = (c: NonMotorClaim) => {
    const gross = computeChain(c.lineItems, c.chain, c.grossAfterStepId, { sumInsured: c.sumInsured, totals: c.totalOverrides }).grossAssessed;
    return buildFeeBill(c.department, gross, c.fee, profile.nonMotorFeeSchedule ?? GIPSA_FALLBACK_SCHEDULE);
  };

  const onBillTo = (c: NonMotorClaim, billTo: BillTo) => {
    const changed = billTo.gstin !== (c.billTo?.gstin ?? '');
    const suggested = changed ? suggestGstMode(profile.gstNumber, billTo.gstin) : null;
    setClaim({ ...c, billTo, fee: suggested ? { ...c.fee, gst: suggested } : c.fee });
  };

  const output = (c: NonMotorClaim, as: 'print' | 'word') => {
    const bill = view === 'fee' && seesEarnings;
    if (as === 'print') {
      if (!bill) return printReport(c, profile);
      printFeeBill(c, profile, live);
    } else {
      try {
        if (!bill) return downloadReportWord(c, profile);
        downloadFeeBillWord(c, profile, live);
      } catch {
        toast.error('Could not make the Word file');
        return;
      }
    }
    if (!live || !firmUid) return;
    // ponytail: offline writes queue and sync later, so the print never waits on the refresh.
    refreshInvoiceOnPrint(db, firmUid, live, nonMotorInvoiceAmounts(billFor(c), c.fee.gst), c.billTo ?? EMPTY_BILL_TO, email)
      .catch(() => toast.error(`Invoice record not updated — ${as === 'print' ? 'printed' : 'saved'} anyway`));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href={backHref} className="text-sm text-primary underline"
          onClick={(e) => { if (isDirty && !window.confirm('Changes are not saved yet. Leave anyway?')) e.preventDefault(); }}>{backLabel}</Link>
        <div className="flex items-center gap-3">
          <p role="status" className={`text-xs ${saveState === 'error' ? 'text-[var(--color-status-danger)]' : 'text-[var(--color-neutral-600)]'}`}>
            {waitingForConnection ? 'Not saved yet — waiting for connection' : STATUS_TEXT[saveState]}
            {saveState === 'error' && <> <button className="underline" onClick={retry}>Retry</button></>}
          </p>
          {claim && (
            <>
              <button type="button" onClick={() => output(claim, 'print')} className={OUTPUT_BUTTON}>
                <Printer size={16} aria-hidden="true" /> Print
              </button>
              <button type="button" onClick={() => output(claim, 'word')} className={OUTPUT_BUTTON}>
                <FileText size={16} aria-hidden="true" /> Word
              </button>
            </>
          )}
        </div>
      </div>
      {claim && <p className="px-4 pb-2 text-right text-xs text-[var(--color-neutral-600)]">Changes made in Word stay in the Word file.</p>}
      {loading ? (
        <p className="p-8 text-sm text-[var(--color-neutral-600)]">Loading report...</p>
      ) : loadError ? (
        <p className="p-8 text-sm text-[var(--color-status-danger)]">
          Could not load this claim. <button className="underline" onClick={reload}>Retry</button>
        </p>
      ) : !claim ? (
        <p className="p-8 text-sm text-[var(--color-neutral-600)]">This claim was not found.</p>
      ) : (
        view === 'check'
          ? <ClaimCheckPage key={claim.id} uid={uid} claim={claim} setClaim={setClaim} />
          : view === 'fee' && seesEarnings
          ? (
            <FeeView claimId={claimId} claim={claim} profile={profile} setClaim={setClaim} invoice={live}
              onBillTo={onBillTo} billFor={billFor} />
          )
          : <ReportPage claim={claim} profile={profile} mode="edit" onChange={setClaim} />
      )}
    </div>
  );
}
