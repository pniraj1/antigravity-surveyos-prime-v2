'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { MODULE_LABELS } from '@/components/admin/AllowedModulesControl';
import {
  ALL_MODULES,
  effectiveRights,
  type AppModule,
  type Rights,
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
  const [rights, setRights] = useState<Rights | null>(null);
  const [failed, setFailed] = useState(false);
  const ref = doc(db, 'team_members', email.trim().toLowerCase());

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const snap = await getDoc(doc(db, 'team_members', email.trim().toLowerCase()));
      const member = snap.exists() ? (snap.data() as TeamRights) : {};
      setRights(effectiveRights({ isTeamMember: true, ceiling, member }));
    } catch {
      setFailed(true);
    }
  }, [email, ceiling]);

  useEffect(() => { void load(); }, [load]);

  const save = async (patch: Partial<Rights>) => {
    if (!rights) return;
    const before = rights;
    setRights({ ...rights, ...patch });
    try {
      await setDoc(ref, patch, { merge: true });
    } catch {
      setRights(before);
      toast.error(`Could not save rights for ${email}`);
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
  if (!rights) return <div className="mt-2 text-[11px] text-muted-foreground">Loading rights…</div>;

  const offered = ALL_MODULES.filter((m) => !ceiling || ceiling.includes(m));
  const toggleModule = (m: AppModule) =>
    save({ modules: offered.filter((x) => (x === m ? !rights.modules.includes(m) : rights.modules.includes(x))) });

  return (
    <div className="mt-2 space-y-1">
      <div className="flex flex-wrap items-center gap-x-3">
        {offered.map((m) => (
          <label key={m} className="inline-flex min-h-[44px] items-center gap-1.5 text-xs text-foreground">
            <input type="checkbox" checked={rights.modules.includes(m)} onChange={() => toggleModule(m)} />
            {MODULE_LABELS[m]}
          </label>
        ))}
      </div>
      {SWITCHES.map(([field, label]) => {
        const on = rights[field];
        return (
          <div key={field} className="flex min-h-[44px] items-center justify-between">
            <span className="text-xs text-foreground">{label}</span>
            <button
              type="button" role="switch" aria-checked={on} aria-label={label}
              onClick={() => save({ [field]: !on })}
              className="relative rounded-full"
              style={{ width: 40, height: 22, border: 'none', cursor: 'pointer', background: on ? 'var(--color-primary)' : 'var(--color-neutral-200)', transition: 'background .2s' }}
            >
              <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 18, height: 18, borderRadius: '50%', background: 'var(--color-neutral-50)', transition: 'left .2s' }} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
