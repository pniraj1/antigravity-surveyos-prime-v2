'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FileText, Printer, Receipt } from 'lucide-react';
import { printReport } from '@/lib/non-motor/print-report';
import { printFeeBill } from '@/lib/non-motor/print-fee-bill';
import { useProfileStore } from '@/stores/profile-store';
import { useNonMotorClaim } from '@/hooks/useNonMotorClaim';
import { useClaimInvoices } from '@/hooks/useClaimInvoices';
import { useAuthStore } from '@/stores/auth-store';
import { db } from '@/lib/firebase/config';
import { refreshInvoiceOnPrint } from '@/lib/invoices/repo';
import { suggestGstMode } from '@/lib/invoices/invoice-rules';
import { buildFeeBill, GIPSA_FALLBACK_SCHEDULE, nonMotorInvoiceAmounts } from '@/lib/non-motor/fee-bill';
import { computeChain } from '@/lib/non-motor/money-chain';
import { InvoicePanel } from '@/components/invoices/InvoicePanel';
import type { BillTo } from '@/types/invoice';
import type { Department, NonMotorClaim } from '@/types/non-motor';
import { ReportPage } from './report/ReportPage';
import { FeeBillPage } from './FeeBillPage';
import { useRights } from '@/hooks/useRights';

const STATUS_TEXT = { idle: '', saving: 'Saving...', saved: 'All changes saved', error: 'Could not save' } as const;

const EMPTY_BILL_TO: BillTo = { office: '', address: '', gstin: '' };

export function ClaimEditor({ uid, claimId, dept, backHref, backLabel }: {
  uid: string; claimId: string; dept: Department; backHref: string; backLabel: string;
}) {
  const startOnFee = useSearchParams()?.get('view') === 'fee'; // set when opened from Invoices
  const [view, setView] = useState<'report' | 'fee'>(startOnFee ? 'fee' : 'report');
  const { seesEarnings } = useRights();
  const profile = useProfileStore((s) => s.profile);
  const { claim: loaded, loading, loadError, reload, setClaim, saveState, retry, isDirty, waitingForConnection } = useNonMotorClaim(uid, claimId);
  const claim = loaded?.department === dept ? loaded : null; // a claim from another department is not found here
  const firmUid = useAuthStore((s) => s.activeWorkspaceUid);
  const email = useAuthStore((s) => s.user?.email) ?? '';
  const { live } = useClaimInvoices(claimId);

  const billFor = (c: NonMotorClaim) => {
    const gross = computeChain(c.lineItems, c.chain, c.grossAfterStepId, { sumInsured: c.sumInsured }).grossAssessed;
    return buildFeeBill(c.department, gross, c.fee, profile.nonMotorFeeSchedule ?? GIPSA_FALLBACK_SCHEDULE);
  };

  const onBillTo = (c: NonMotorClaim, billTo: BillTo) => {
    const changed = billTo.gstin !== (c.billTo?.gstin ?? '');
    const suggested = changed ? suggestGstMode(profile.gstNumber, billTo.gstin) : null;
    setClaim({ ...c, billTo, fee: suggested ? { ...c.fee, gst: suggested } : c.fee });
  };

  const print = (c: NonMotorClaim) => {
    if (view !== 'fee' || !seesEarnings) return printReport(c, profile);
    printFeeBill(c, profile, live);
    if (!live || !firmUid) return;
    // ponytail: offline writes queue and sync later, so the print never waits on the refresh.
    refreshInvoiceOnPrint(db, firmUid, live, nonMotorInvoiceAmounts(billFor(c), c.fee.gst), c.billTo ?? EMPTY_BILL_TO, email)
      .catch(() => toast.error('Invoice record not updated — printed anyway'));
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
            <div role="group" aria-label="View" className="flex overflow-hidden rounded border border-[var(--color-neutral-200)] text-sm">
              {([['report', 'Report', FileText], ['fee', 'Fee bill', Receipt]] as const).filter(([v]) => v === 'report' || seesEarnings).map(([v, label, Icon]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                  className={`inline-flex items-center gap-1 px-3 py-1 ${view === v ? 'bg-primary text-white' : ''}`}>
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          )}
          {claim && (
            <button type="button" onClick={() => print(claim)}
              className="inline-flex items-center gap-1 rounded border border-[var(--color-neutral-200)] px-3 py-1 text-sm">
              <Printer size={16} aria-hidden="true" /> Print
            </button>
          )}
        </div>
      </div>
      {loading ? (
        <p className="p-8 text-sm text-[var(--color-neutral-600)]">Loading report...</p>
      ) : loadError ? (
        <p className="p-8 text-sm text-[var(--color-status-danger)]">
          Could not load this claim. <button className="underline" onClick={reload}>Retry</button>
        </p>
      ) : !claim ? (
        <p className="p-8 text-sm text-[var(--color-neutral-600)]">This claim was not found.</p>
      ) : (
        view === 'fee' && seesEarnings
          ? (
            <>
              <InvoicePanel claimId={claimId} claimKind="nonMotor" claimLabel={claim.insuredName} insurer={claim.insurerName}
                billTo={claim.billTo ?? EMPTY_BILL_TO} onBillTo={(b) => onBillTo(claim, b)}
                amounts={nonMotorInvoiceAmounts(billFor(claim), claim.fee.gst)} />
              <FeeBillPage claim={claim} profile={profile} mode="edit" onChange={setClaim} invoice={live} />
            </>
          )
          : <ReportPage claim={claim} profile={profile} mode="edit" onChange={setClaim} />
      )}
    </div>
  );
}
