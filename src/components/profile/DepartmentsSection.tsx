'use client';

import { Layers } from 'lucide-react';
import { useRights } from '@/hooks/useRights';
import { useProfileStore } from '@/stores/profile-store';
import { DEPARTMENTS } from '@/lib/non-motor/departments';
import type { Department } from '@/types/non-motor';

const ORDER = Object.keys(DEPARTMENTS) as Department[];

export function DepartmentsSection() {
  const { profile, updateProfile } = useProfileStore();
  const { modules } = useRights();
  const enabled = profile.enabledDepartments ?? [];

  const toggle = (d: Department) =>
    updateProfile({ enabledDepartments: enabled.includes(d) ? enabled.filter(x => x !== d) : [...enabled, d] });

  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border">
      <div className="px-6 py-4 flex items-center gap-2 border-b border-border" style={{ background: 'var(--color-neutral-100)' }}>
        <Layers size={14} className="text-primary" />
        <span className="text-sm font-medium text-foreground">Departments</span>
      </div>
      <div className="p-5 space-y-2">
        {ORDER.map(d => {
          const { label, icon: Icon, available: offered } = DEPARTMENTS[d];
          const inPlan = modules.includes(d);
          const available = offered && inPlan;
          const on = enabled.includes(d) && inPlan;
          return (
            <div key={d} className="flex items-center gap-3 px-3 rounded-xl" style={{ minHeight: 44, opacity: available ? 1 : 0.5 }}>
              <Icon size={16} className="text-primary" />
              <span className="text-sm text-foreground">{label}</span>
              {!offered ? <span className="text-[10px] text-muted-foreground">Coming soon</span> : !inPlan && <span className="text-[10px] text-muted-foreground">Not in your plan</span>}
              <button
                type="button" role="switch" aria-checked={on} aria-label={label}
                disabled={!available} onClick={() => toggle(d)}
                className="ml-auto relative rounded-full"
                style={{ width: 40, height: 22, border: 'none', cursor: available ? 'pointer' : 'not-allowed', background: on ? 'var(--color-primary)' : 'var(--color-neutral-200)', transition: 'background .2s' }}
              >
                <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 18, height: 18, borderRadius: '50%', background: 'var(--color-neutral-50)', transition: 'left .2s' }} />
              </button>
            </div>
          );
        })}
        <p className="text-[10px] text-muted-foreground pt-1">Turn on the survey departments you work in. Motor is always on.</p>
      </div>
    </div>
  );
}
