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

const URGENCY_PILL: Partial<Record<Urgency, React.CSSProperties>> = {
  late: { background: 'var(--color-status-warning-tint)', color: 'var(--color-status-warning)' },
  overdue: { background: 'var(--color-status-danger-tint)', color: 'var(--color-status-danger)' },
};
const PILL = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs whitespace-nowrap';
const GREY = 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-600)]';

/** Dashboard row cell: stage pill (amber when it's on you), owner word for screen readers, days pill. */
export function ClaimRowStage({ claim }: { claim: ClaimsListItem }) {
  const { label, owner, days, urgency } = claim.next;
  const o = owner === 'done' ? null : OWNER[owner];
  const mine = owner === 'you';
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span
        title={label}
        className={`${PILL} min-w-0 max-w-[240px] ${mine ? 'bg-primary/15 text-[var(--color-neutral-900)]' : GREY}`}
      >
        {o && <o.Icon size={12} aria-hidden className={mine ? 'text-primary shrink-0' : 'shrink-0'} />}
        {o && <span className="sr-only">{o.word}: </span>}
        <span className="truncate">{label}</span>
      </span>
      {owner !== 'done' && (
        <span className={`${PILL} justify-center min-w-[44px] ${URGENCY_PILL[urgency] ? '' : GREY}`} style={URGENCY_PILL[urgency]}>
          {days} d
        </span>
      )}
    </div>
  );
}
