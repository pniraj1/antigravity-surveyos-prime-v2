'use client';

import Link from 'next/link';
import { Printer } from 'lucide-react';
import { printReport } from '@/lib/non-motor/print-report';
import { useProfileStore } from '@/stores/profile-store';
import { useNonMotorClaim } from '@/hooks/useNonMotorClaim';
import { ReportPage } from './report/ReportPage';

const STATUS_TEXT = { idle: '', saving: 'Saving...', saved: 'All changes saved', error: 'Could not save' } as const;

export function ClaimEditor({ uid, claimId, backHref, backLabel }: {
  uid: string; claimId: string; backHref: string; backLabel: string;
}) {
  const profile = useProfileStore((s) => s.profile);
  const { claim, loading, loadError, reload, setClaim, saveState, retry } = useNonMotorClaim(uid, claimId);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href={backHref} className="text-sm text-primary underline">{backLabel}</Link>
        <div className="flex items-center gap-3">
          <p role="status" className={`text-xs ${saveState === 'error' ? 'text-[var(--color-status-danger)]' : 'text-[var(--color-neutral-600)]'}`}>
            {STATUS_TEXT[saveState]}
            {saveState === 'error' && <> <button className="underline" onClick={retry}>Retry</button></>}
          </p>
          {claim && (
            <button type="button" onClick={() => printReport(claim, profile)}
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
        <ReportPage claim={claim} profile={profile} mode="edit" onChange={setClaim} />
      )}
    </div>
  );
}
