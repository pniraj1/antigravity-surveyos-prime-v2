'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileText, Printer, Receipt } from 'lucide-react';
import { printReport } from '@/lib/non-motor/print-report';
import { printFeeBill } from '@/lib/non-motor/print-fee-bill';
import { useProfileStore } from '@/stores/profile-store';
import { useNonMotorClaim } from '@/hooks/useNonMotorClaim';
import type { Department } from '@/types/non-motor';
import { ReportPage } from './report/ReportPage';
import { FeeBillPage } from './FeeBillPage';

const STATUS_TEXT = { idle: '', saving: 'Saving...', saved: 'All changes saved', error: 'Could not save' } as const;

export function ClaimEditor({ uid, claimId, dept, backHref, backLabel }: {
  uid: string; claimId: string; dept: Department; backHref: string; backLabel: string;
}) {
  const [view, setView] = useState<'report' | 'fee'>('report');
  const profile = useProfileStore((s) => s.profile);
  const { claim: loaded, loading, loadError, reload, setClaim, saveState, retry, isDirty, waitingForConnection } = useNonMotorClaim(uid, claimId);
  const claim = loaded?.department === dept ? loaded : null; // a claim from another department is not found here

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
            <div role="group" aria-label="View" className="flex overflow-hidden rounded border border-[var(--color-neutral-300)] text-sm">
              {([['report', 'Report', FileText], ['fee', 'Fee bill', Receipt]] as const).map(([v, label, Icon]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                  className={`inline-flex items-center gap-1 px-3 py-1 ${view === v ? 'bg-primary text-white' : ''}`}>
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          )}
          {claim && (
            <button type="button" onClick={() => (view === 'fee' ? printFeeBill : printReport)(claim, profile)}
              className="inline-flex items-center gap-1 rounded border border-[var(--color-neutral-300)] px-3 py-1 text-sm">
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
        view === 'fee'
          ? <FeeBillPage claim={claim} profile={profile} mode="edit" onChange={setClaim} />
          : <ReportPage claim={claim} profile={profile} mode="edit" onChange={setClaim} />
      )}
    </div>
  );
}
