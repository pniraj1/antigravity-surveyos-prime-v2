'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { ClaimData } from '@/types/claim';
import { useClaimStore } from '@/stores/claim-store';
import { progressSummary } from '@/lib/claims/dispatch';
import { sinceLabel } from '@/components/dashboard/ClaimRowProgress';

const ASK = 'On hold because…';

/** Waiting line, Mark done, and hold note under the sidebar claim badge. Hidden once every step is done. */
export function SidebarClaimProgress({ claim }: { claim: ClaimData }) {
  const p = progressSummary(claim);
  const saved = claim.heldNote ?? '';
  const [note, setNote] = useState(saved);
  useEffect(() => { setNote(saved); }, [saved, claim.id]);

  if (!p.label) return null;
  const since = sinceLabel(p.since);

  const save = () => {
    const next = note.trim();
    if (next === saved) return;
    useClaimStore.getState().updateClaim({ heldNote: next || undefined });
  };

  const markDone = () => {
    const id = p.nextId;
    if (!id) return;
    const before = claim.stepsDoneAt;
    useClaimStore.getState().updateClaim({ stepsDoneAt: { ...before, [id]: new Date().toISOString() } });
    toast.success(`Marked done: ${p.label!.replace(/^Waiting: /, '')}`, {
      action: { label: 'Undo', onClick: () => useClaimStore.getState().updateClaim({ stepsDoneAt: before }) },
    });
  };

  return (
    <div className="mt-2 pl-1 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-neutral-600)]">
        <span className="min-w-0">
          {p.label}
          {since && ` · since ${since}`}
          {` · ${p.done} of ${p.total}`}
        </span>
        <button
          onClick={markDone}
          title="Mark this step done by hand"
          className="shrink-0 px-2 py-1 rounded-md border border-border text-[11px] font-medium hover:bg-[var(--color-status-success-tint)] hover:text-[var(--color-status-success)]"
        >
          Mark done
        </button>
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={save}
        aria-label={ASK}
        placeholder={ASK}
        className="w-full text-[11px] bg-transparent border border-[var(--color-neutral-200)] rounded px-1.5 py-1"
      />
    </div>
  );
}
