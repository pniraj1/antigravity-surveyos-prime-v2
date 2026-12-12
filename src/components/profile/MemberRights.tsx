'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useProfileStore } from '@/stores/profile-store';
import { MODULE_LABELS } from '@/components/admin/AllowedModulesControl';
import {
  ALL_MODULES,
  effectiveRights,
  usesInvoiceSeries,
  type AppModule,
  type TeamRights,
} from '@/lib/rights/rights';

interface MemberRightsProps {
  email: string;
  ceiling: AppModule[] | undefined;
}

type Field = 'canAssignInvoice' | 'canCancelInvoice' | 'seesEarnings';
const SWITCHES: [Field, string][] = [
  ['canAssignInvoice', 'Assign invoice numbers'],
  ['canCancelInvoice', 'Cancel invoices'],
  ['seesEarnings', 'Sees fees and earnings'],
];

export function MemberRights({ email, ceiling }: MemberRightsProps) {
  const profile = useProfileStore((s) => s.profile);
  const invoiceSeriesOn = usesInvoiceSeries(profile);
  const [member, setMember] = useState<TeamRights | null>(null);
  const busy = useRef(false);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const path = email.trim().toLowerCase();

  const load = useCallback(async () => {
    setFailed(false);
    setMissing(false);
    try {
      const snap = await getDoc(doc(db, 'team_members', path));
      // Rules only let an owner create a member record with firmOwnerUid, so a legacy member with none can't be edited here.
      setMissing(!snap.exists());
      setMember(snap.exists() ? (snap.data() as TeamRights) : {});
    } catch {
      setFailed(true);
    }
  }, [path]);

  useEffect(() => { void load(); }, [load]);

  const save = async (patch: TeamRights) => {
    if (!member || busy.current) return;
    busy.current = true;
    const before = member;
    setMember({ ...member, ...patch });
    try {
      await setDoc(doc(db, 'team_members', path), patch, { merge: true });
    } catch {
      setMember(before);
      toast.error(`Could not save rights for ${email}`);
    } finally {
      busy.current = false;
    }
  };

  if (failed) {
    return (
      <div className="mt-2 flex items-center gap-2 text-[11px] text-status-danger">
        Rights could not be loaded
        <button type="button" onClick={() => void load()} className="min-h-[44px] px-2 font-medium text-primary hover:underline">
          Retry
        </button>
      </div>
    );
  }
  if (missing) {
    return <div className="mt-2 text-[11px] text-muted-foreground">No rights record for this member. Remove and re-add them to set rights.</div>;
  }
  if (!member) return <div className="mt-2 text-[11px] text-muted-foreground">Loading rights…</div>;

  const rights = effectiveRights({ isTeamMember: true, ceiling, member });
  const noInvoicing = !rights.modules.includes('invoicing');
  const offered = ALL_MODULES.filter((m) => !ceiling || ceiling.includes(m));
  // Hide, never delete: keep saved modules that are outside the current ceiling.
  const saved = member.modules ?? rights.modules;
  const toggleModule = (m: AppModule) =>
    save({ modules: ALL_MODULES.filter((x) => (x === m ? !rights.modules.includes(m) : saved.includes(x))) });

  return (
    <div className="mt-2 space-y-1">
      <div className="flex flex-wrap items-center gap-x-3">
        {offered
          .filter((m) => invoiceSeriesOn || m !== 'invoicing')
          .map((m) => (
            <label key={m} className="inline-flex min-h-[44px] items-center gap-1.5 text-xs text-foreground">
              <input type="checkbox" checked={rights.modules.includes(m)} onChange={() => toggleModule(m)} />
              {MODULE_LABELS[m]}
            </label>
          ))}
      </div>
      {SWITCHES
        .filter(([field]) => invoiceSeriesOn || (field !== 'canAssignInvoice' && field !== 'canCancelInvoice'))
        .map(([field, label]) => {
        const on = rights[field];
        const locked = noInvoicing && field !== 'seesEarnings';
        return (
          <div key={field} className="flex min-h-[44px] items-center justify-between">
            <span className="text-xs text-foreground">
              {label}
              {locked && <span className="ml-2 text-[10px] text-muted-foreground">Needs Invoicing</span>}
            </span>
            <button
              type="button" role="switch" aria-checked={on} aria-label={label}
              disabled={locked}
              onClick={() => save({ [field]: !on })}
              className="relative rounded-full"
              style={{ width: 40, height: 22, border: 'none', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.5 : 1, background: on ? 'var(--color-primary)' : 'var(--color-neutral-200)', transition: 'background .2s' }}
            >
              <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 18, height: 18, borderRadius: '50%', background: 'var(--color-neutral-50)', transition: 'left .2s' }} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
