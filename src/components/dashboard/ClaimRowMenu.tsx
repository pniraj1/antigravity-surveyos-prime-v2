'use client';

import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { MoreHorizontal } from 'lucide-react';
import { getClaim, saveClaim } from '@/lib/storage/indexeddb';
import { toggleFeePaid } from '@/lib/claims/fee-status';
import { isClaimCompleted } from '@/lib/claims/progress';
import { applyToClaims, withCourieredAt, withPortalUploaded } from '@/lib/claims/dispatch';
import { completionPatch } from '@/lib/drive/scan-status';
import { setCompletedInScan } from '@/lib/drive/scan-status-sync';
import type { ClaimsListItem } from './ClaimRowProgress';

const validDate = (v: string) => v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && Number(v.slice(0, 4)) >= 2000);
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const broadcast = () => {
  const channel = new BroadcastChannel('surveyos_claims_sync');
  channel.postMessage('CLAIMS_UPDATED');
  channel.close();
};
const item = 'w-full text-left px-3 py-1.5 rounded-md hover:bg-[var(--color-neutral-100)] disabled:opacity-40 disabled:cursor-not-allowed';

export interface ClaimRowMenuProps {
  claim: ClaimsListItem;
  isTeamMember: boolean;
  onArchive: (id: string, vehicleNo: string) => void;
  onDelete: (id: string, vehicleNo: string) => void;
}

/** Per-row actions: courier date, portal, fee, complete, archive/restore, delete. */
export function ClaimRowMenu({ claim, isTeamMember, onArchive, onDelete }: ClaimRowMenuProps) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => { if (ref.current) ref.current.open = false; };
  const [date, setDate] = useState(claim.courieredAt ?? '');
  const [portal, setPortal] = useState(!!claim.portalUploadedAt);
  const savedDate = useRef(claim.courieredAt ?? '');
  useEffect(() => { setDate(claim.courieredAt ?? ''); savedDate.current = claim.courieredAt ?? ''; }, [claim.courieredAt]);
  useEffect(() => { setPortal(!!claim.portalUploadedAt); }, [claim.portalUploadedAt]);
  const vehicleNo = claim.vehicleNo || 'Unknown';

  const saveDate = (value: string) => {
    if (!validDate(value) || value === savedDate.current) return;
    const prev = savedDate.current;
    savedDate.current = value;
    // Menu stays open: a keyboard-typed date is valid after its first digit.
    applyToClaims([claim.id], (c) => withCourieredAt(c, value)).catch(() => {
      savedDate.current = prev;
      setDate(prev);
      toast.error("Couldn't save the courier date — try again.");
    });
  };

  const togglePortal = (checked: boolean) => {
    setPortal(checked);
    close();
    applyToClaims([claim.id], (c) => withPortalUploaded(c, checked, new Date().toISOString())).catch(() => {
      setPortal(!checked);
      toast.error("Couldn't save the portal tick — try again.");
    });
  };

  const toggleFee = async () => {
    close();
    const fullClaim = await getClaim(claim.id);
    if (!fullClaim) return;
    await saveClaim(toggleFeePaid(fullClaim));
    broadcast();
  };

  const toggleComplete = async () => {
    close();
    const at = new Date().toISOString();
    let target = false;
    try {
      // applyToClaims mirrors the change into an open claim, so its autosave can't undo it.
      const n = await applyToClaims([claim.id], (c) => {
        target = !isClaimCompleted(c);
        return { ...c, ...completionPatch(target, at) };
      });
      const saved = n > 0 ? await getClaim(claim.id) : undefined;
      if (saved) void setCompletedInScan(saved, target, at);
    } catch {
      toast.error("Couldn't update the claim — try again.");
    }
  };

  const restore = async () => {
    close();
    const fullClaim = await getClaim(claim.id);
    if (fullClaim) {
      await saveClaim({ ...fullClaim, isActive: true });
      broadcast();
      toast.success('Claim restored');
    }
  };

  return (
    <details ref={ref} name="claim-row-menu" className="relative" onClick={stop}>
      <summary aria-label="Claim actions" className="list-none cursor-pointer p-1 rounded-md text-muted-foreground hover:bg-[var(--color-neutral-100)] [&::-webkit-details-marker]:hidden">
        <MoreHorizontal size={16} />
      </summary>
      <div className="absolute right-0 top-full mt-1 z-20 w-56 max-md:fixed max-md:inset-x-4 max-md:bottom-4 max-md:top-auto max-md:mt-0 max-md:w-auto p-1.5 rounded-xl border border-border bg-card shadow-lg text-xs flex flex-col gap-0.5">
        <label className="px-3 py-1.5 flex items-center justify-between gap-2">
          Couriered on
          <input
            type="date"
            aria-label="Couriered on"
            value={date}
            onChange={(e) => { setDate(e.target.value); saveDate(e.target.value); }}
            onBlur={() => saveDate(date)}
            className="w-[112px] text-[11px] bg-transparent border border-border rounded px-1 py-0.5"
          />
        </label>
        <label className="px-3 py-1.5 flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={portal} onChange={(e) => togglePortal(e.target.checked)} />
          Uploaded to portal
        </label>
        <button className={item} onClick={() => void toggleFee()}>{claim.feePaid ? 'Mark unpaid' : 'Fee received'}</button>
        <button className={item} onClick={() => void toggleComplete()}>{claim.isCompleted ? 'Mark incomplete' : 'Mark complete'}</button>
        {claim.isActive ? (
          <button
            className={item}
            disabled={!claim.isCompleted}
            title={claim.isCompleted ? 'Archive claim' : 'Complete all sections before archiving'}
            onClick={() => { close(); onArchive(claim.id, vehicleNo); }}
          >
            {claim.isCompleted ? 'Archive' : 'Archive (complete first)'}
          </button>
        ) : (
          <button className={item} onClick={() => void restore()}>Restore</button>
        )}
        {!claim.isActive && !isTeamMember && (
          <button
            className={`${item} text-[var(--color-status-danger)]`}
            title="Delete Permanently"
            onClick={() => { close(); onDelete(claim.id, vehicleNo); }}
          >
            Delete permanently
          </button>
        )}
      </div>
    </details>
  );
}
