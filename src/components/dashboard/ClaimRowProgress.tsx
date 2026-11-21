'use client';

import React from 'react';
import { User, Wrench, Building2, Pause } from 'lucide-react';
import type { ClaimSlice } from '@/stores/slices/claimSlice';
import type { Owner, Urgency } from '@/lib/claims/stage';

export type ClaimsListItem = ClaimSlice['claimsList'][number];

/** '5 Nov' from an ISO timestamp or a date-only 'YYYY-MM-DD' (parsed as local). */
export const sinceLabel = (since?: string): string =>
  since
    ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(since) ? `${since}T00:00` : since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    : '';

const OWNER: Record<Exclude<Owner, 'done'>, { word: string; Icon: typeof User }> = {
  you: { word: 'You', Icon: User },
  garage: { word: 'Garage', Icon: Wrench },
  insurer: { word: 'Insurer', Icon: Building2 },
  held: { word: 'On hold', Icon: Pause },
};

const URGENCY_COLOUR: Partial<Record<Urgency, string>> = {
  late: 'var(--color-status-warning)',
  overdue: 'var(--color-status-danger)',
};

/** Dashboard row cell: stage label, who holds it, days in stage. */
export function ClaimRowStage({ claim }: { claim: ClaimsListItem }) {
  const { label, owner, days, urgency } = claim.next;
  const o = owner === 'done' ? null : OWNER[owner];
  return (
    <div className="flex items-start justify-between gap-2 min-w-0 text-[11px]">
      <div className="flex flex-col gap-1 min-w-0">
        <span title={label} className="truncate text-[var(--color-neutral-900)]">{label}</span>
        {o && (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <o.Icon size={11} aria-hidden /> {o.word}
          </span>
        )}
      </div>
      {owner !== 'done' && (
        <span className="shrink-0" style={{ color: URGENCY_COLOUR[urgency] }}>{days} d</span>
      )}
    </div>
  );
}
