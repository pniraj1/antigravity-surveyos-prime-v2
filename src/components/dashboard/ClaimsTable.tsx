'use client';

import React, { useState } from 'react';
import { FileCheck, Plus } from 'lucide-react';
import { useUIStore } from '@/stores/ui-store';
import type { Owner } from '@/lib/claims/stage';
import { ClaimRowStage, type ClaimsListItem } from './ClaimRowProgress';
import { ClaimRowMenu } from './ClaimRowMenu';
import { CourierBatchBar } from './CourierBatchBar';

const GROUPS: [Owner, string][] = [
  ['you', 'On you'],
  ['garage', 'Waiting on garage'],
  ['insurer', 'Waiting on insurer'],
  ['held', 'On hold'],
  ['done', 'Closed'],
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

const GRID = 'grid grid-cols-[150px_minmax(0,1fr)_220px_64px_32px] gap-4 items-center px-6';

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
  const groups: [string | null, ClaimsListItem[]][] = archived
    ? [[null, shown]]
    : GROUPS.map(([owner, title]): [string, ClaimsListItem[]] => [
        title,
        shown.filter((c) => c.next.owner === owner).sort((a, b) => b.next.days - a.next.days),
      ]).filter(([, rows]) => rows.length > 0);
  const sendable = (c: ClaimsListItem) => !readOnly && c.next.label === 'Send to insurer';
  const batchIds = selectedIds.filter((id) => displayClaims.some((c) => c.id === id && sendable(c)));

  return (
    <div className="space-y-3">
      {!archived && (
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.id}
              aria-pressed={chip === c.id}
              onClick={() => setChip(chip === c.id ? null : c.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                chip === c.id ? 'bg-[var(--color-neutral-900)] text-white border-transparent' : 'bg-card border-border text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-50)]'
              }`}
              style={c.danger && chip !== c.id ? { color: 'var(--color-status-danger)' } : undefined}
            >
              {c.text}
            </button>
          ))}
        </div>
      )}

      {/* ponytail: overflow-x only on phones; on desktop it would clip the row menus. */}
      <div className="rounded-2xl bg-card border border-border shadow-sm overflow-x-auto md:overflow-visible">
        <div className="min-w-[640px]">
          {!readOnly && <CourierBatchBar ids={batchIds} onDone={() => setSelectedIds([])} />}
          <div className={`${GRID} py-3 rounded-t-2xl text-[10px] font-medium uppercase tracking-[0.15em] border-b border-border text-[var(--color-neutral-400)] bg-[var(--color-neutral-50)]`}>
            <span>Vehicle</span>
            <span>Insured · insurer · report</span>
            <span>Stage</span>
            <span className="text-right">Days</span>
            <span />
          </div>
          {/* ponytail: no 50-row cap; every active claim is listed. Add paging if lists get long. */}
          {groups.map(([title, rows]) => (
            <section key={title ?? 'all'}>
              {title && (
                <h3 className="px-6 pt-4 pb-1 text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground">{title}</h3>
              )}
              <div className="divide-y divide-[var(--color-neutral-100)]">
                {rows.map((claim) => {
                  const parties = [claim.insuredName, claim.insurerName, claim.reportNo || 'Draft'].filter(Boolean).join(' · ');
                  return (
                    <div
                      key={claim.id}
                      data-claim-id={claim.id}
                      onClick={() => openClaim(claim.id)}
                      className={`${GRID} py-3 cursor-pointer transition-colors hover:bg-[var(--color-neutral-50)]`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {sendable(claim) && (
                          <input
                            type="checkbox"
                            aria-label="Select claim"
                            checked={selectedIds.includes(claim.id)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setSelectedIds((ids) => e.target.checked ? [...ids, claim.id] : ids.filter((i) => i !== claim.id))}
                          />
                        )}
                        <span className="font-mono text-[15px] uppercase truncate text-[var(--color-neutral-900)]">{claim.vehicleNo || 'Unknown'}</span>
                      </div>
                      <span className="text-xs text-muted-foreground truncate" title={parties}>{parties}</span>
                      {/* Stage cell spans the Days column too: ClaimRowStage puts the days at its right edge. */}
                      <div className="col-span-2 min-w-0"><ClaimRowStage claim={claim} /></div>
                      <div className="flex justify-end">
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
    </div>
  );
}
