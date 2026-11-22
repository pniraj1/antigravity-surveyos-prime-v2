'use client';

import React, { useState } from 'react';
import { FileCheck, Plus, User, Wrench, Building2, Pause, CheckCircle2 } from 'lucide-react';
import { useUIStore } from '@/stores/ui-store';
import type { Owner } from '@/lib/claims/stage';
import { ClaimRowStage, type ClaimsListItem } from './ClaimRowProgress';
import { ClaimRowMenu } from './ClaimRowMenu';
import { CourierBatchBar } from './CourierBatchBar';

const GROUPS: [Owner, string, typeof User][] = [
  ['you', 'On you', User],
  ['garage', 'Waiting on garage', Wrench],
  ['insurer', 'Waiting on insurer', Building2],
  ['held', 'On hold', Pause],
  ['done', 'Closed', CheckCircle2],
];

type ChipId = 'you' | 'garage' | 'insurer' | 'outstanding' | 'overdue';
const unpaid = (c: ClaimsListItem) => !c.feePaid && c.feeTotal > 0;
const CHIP_TEST: Record<ChipId, (c: ClaimsListItem) => boolean> = {
  you: (c) => c.next.owner === 'you',
  garage: (c) => c.next.owner === 'garage',
  insurer: (c) => c.next.owner === 'insurer',
  outstanding: unpaid,
  overdue: (c) => c.next.urgency === 'overdue',
};


export interface ClaimsTableProps {
  displayClaims: ClaimsListItem[];
  viewAsSurveyor: unknown;
  openClaim: (id: string) => void;
  /** Archived view: flat list in the given order, no groups or chips. */
  archived: boolean;
  isTeamMember: boolean;
  hideFees: boolean;
  onArchive: (id: string, vehicleNo: string) => void;
  onDelete: (id: string, vehicleNo: string) => void;
}

export function ClaimsTable({ displayClaims, viewAsSurveyor, openClaim, archived, isTeamMember, hideFees, onArchive, onDelete }: ClaimsTableProps) {
  const setNewClaimDialogOpen = useUIStore((s) => s.setNewClaimDialogOpen);
  const [chip, setChip] = useState<ChipId | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const readOnly = !!viewAsSurveyor;

  if (displayClaims.length === 0) {
    return (
      <div className="rounded-2xl bg-card border border-border shadow-sm p-16 text-center flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5 bg-[var(--color-neutral-100)]">
          <FileCheck size={28} className="text-[var(--color-neutral-400)]" />
        </div>
        <div className="text-base font-medium mb-1 text-[var(--color-neutral-900)]">No claims yet</div>
        <div className="text-sm text-[var(--color-neutral-400)]">
          Start with a vehicle number. Prime then takes you through documents, checks and the report.
        </div>
        <button
          onClick={() => setNewClaimDialogOpen(true)}
          className="mt-6 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[var(--color-neutral-900)] text-primary"
        >
          <Plus size={14} />
          New claim
        </button>
      </div>
    );
  }

  const count = (id: ChipId) => displayClaims.filter(CHIP_TEST[id]).length;
  const outstanding = displayClaims.filter(unpaid).reduce((sum, c) => sum + (c.feeTotal || 0), 0);
  const chips: { id: ChipId; text: string; danger?: boolean }[] = [
    { id: 'you', text: `On you ${count('you')}` },
    { id: 'garage', text: `Garage ${count('garage')}` },
    { id: 'insurer', text: `Insurer fee ${count('insurer')}` },
    ...(hideFees ? [] : [{ id: 'outstanding' as const, text: `₹${outstanding.toLocaleString('en-IN')}` }]),
    { id: 'overdue', text: `Overdue ${count('overdue')}`, danger: true },
  ];

  const shown = chip && !archived ? displayClaims.filter(CHIP_TEST[chip]) : displayClaims;
  const groups: [string | null, typeof User | null, ClaimsListItem[]][] = archived
    ? [[null, null, shown]]
    : GROUPS.map(([owner, title, Icon]): [string, typeof User, ClaimsListItem[]] => [
        title,
        Icon,
        shown.filter((c) => c.next.owner === owner).sort((a, b) => b.next.days - a.next.days),
      ]).filter(([, , rows]) => rows.length > 0);
  const sendable = (c: ClaimsListItem) => !readOnly && c.next.label === 'Send to insurer';
  const batchIds = selectedIds.filter((id) => shown.some((c) => c.id === id && sendable(c)));

  return (
    <div className="space-y-3">
      {!archived && (
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.id}
              aria-pressed={chip === c.id}
              onClick={() => setChip(chip === c.id ? null : c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                chip === c.id ? 'bg-primary/15 border-primary text-[var(--color-neutral-900)]' : 'bg-card border-border text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-50)]'
              }`}
              style={c.danger && chip !== c.id ? { color: 'var(--color-status-danger)' } : undefined}
            >
              {c.text}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-card border border-border shadow-sm">
        {!readOnly && <CourierBatchBar ids={batchIds} onDone={() => setSelectedIds([])} />}
        {/* ponytail: no 50-row cap; every active claim is listed. Add paging if lists get long. */}
        {groups.map(([title, Icon, rows], gi) => (
          <section key={title ?? 'all'} className={gi > 0 ? 'border-t border-border' : ''}>
            {title && Icon && (
              <div className="flex items-center gap-2 px-5 pt-4 pb-2 text-sm font-medium text-[var(--color-neutral-900)]">
                <Icon size={15} aria-hidden className={title === 'On you' ? 'text-primary' : 'text-[var(--color-neutral-400)]'} />
                <h3>{title}</h3>
                <span className="font-normal text-[var(--color-neutral-400)]">{rows.length}</span>
              </div>
            )}
            <div className="divide-y divide-[var(--color-neutral-100)]">
              {rows.map((claim) => {
                const parties = [claim.insuredName, claim.insurerName, claim.reportNo || 'Draft'].filter(Boolean).join(' · ');
                return (
                  <div
                    key={claim.id}
                    data-claim-id={claim.id}
                    onClick={() => openClaim(claim.id)}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 cursor-pointer transition-colors hover:bg-[var(--color-neutral-50)]"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1 basis-56">
                      {sendable(claim) && (
                        <input
                          type="checkbox"
                          aria-label="Select claim"
                          checked={selectedIds.includes(claim.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setSelectedIds((ids) => e.target.checked ? [...ids, claim.id] : ids.filter((i) => i !== claim.id))}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-[15px] font-medium uppercase truncate text-[var(--color-neutral-900)]">{claim.vehicleNo || 'Unknown'}</div>
                        <div className="text-[13px] text-[var(--color-neutral-600)] truncate" title={parties}>{parties}</div>
                      </div>
                    </div>
                    {/* ponytail: flex-wrap puts the stage under the vehicle on phones; no separate mobile layout. */}
                    <div className="flex items-center gap-2 min-w-0">
                      <ClaimRowStage claim={claim} />
                      {!readOnly && <ClaimRowMenu claim={claim} isTeamMember={isTeamMember} onArchive={onArchive} onDelete={onDelete} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
