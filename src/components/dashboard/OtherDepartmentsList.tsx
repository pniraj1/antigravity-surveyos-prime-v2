'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DEPARTMENTS } from '@/lib/non-motor/departments';
import { listNonMotorClaims } from '@/lib/non-motor/repo';
import type { Department, NonMotorClaim } from '@/types/non-motor';

type Loaded = Partial<Record<Department, NonMotorClaim[] | 'failed'>>;

/** Claims from the other departments, merged newest first. Each department loads (and retries) on its own. */
export function OtherDepartmentsList({ uid, departments }: { uid: string; departments: Department[] }) {
  const [loaded, setLoaded] = useState<Loaded>({});
  const generation = useRef(0); // bumped when uid/departments change; older answers are dropped

  const load = useCallback((d: Department) => {
    const g = generation.current;
    const keep = (v: NonMotorClaim[] | 'failed') => { if (generation.current === g) setLoaded((l) => ({ ...l, [d]: v })); };
    listNonMotorClaims(uid, d).then(keep, () => keep('failed'));
  }, [uid]);

  const key = departments.join(',');
  useEffect(() => {
    generation.current += 1;
    setLoaded({});
    departments.forEach(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for departments
  }, [key, load]);

  if (departments.length === 0) return null;

  const failed = departments.filter((d) => loaded[d] === 'failed');
  const rows = departments
    .flatMap((d) => (Array.isArray(loaded[d]) ? (loaded[d] as NonMotorClaim[]).map((c) => ({ c, d })) : []))
    .sort((a, b) => b.c.updatedAt - a.c.updatedAt);
  const pending = departments.some((d) => loaded[d] === undefined);

  return (
    <div className="space-y-2">
      {failed.map((d) => (
        <p key={d} className="text-sm text-[var(--color-status-danger)]">
          Could not load {DEPARTMENTS[d].label} claims.{' '}
          <button type="button" className="underline" onClick={() => { setLoaded((l) => ({ ...l, [d]: undefined })); load(d); }}>Retry</button>
        </p>
      ))}
      {rows.length > 0 && (
        <ul className="divide-y divide-[var(--color-neutral-100)] rounded-lg border border-[var(--color-neutral-200)] bg-white">
          {rows.map(({ c, d }) => (
            <li key={`${d}-${c.id}`}>
              <Link
                href={`/w/${d}/?claim=${c.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-[var(--color-neutral-50)]"
              >
                <span className="rounded-full bg-[var(--color-neutral-100)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-widest text-[var(--color-neutral-600)]">{DEPARTMENTS[d].label}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--color-neutral-900)]">{c.insuredName || 'Untitled'}</span>
                <span className="text-xs text-[var(--color-neutral-600)]">{c.insurerName}</span>
                <span className="font-mono text-xs text-[var(--color-neutral-600)]">{c.ourRef}</span>
                <span className="text-xs text-[var(--color-neutral-400)]">{new Date(c.updatedAt).toLocaleDateString('en-IN')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pending && <p className="text-sm text-[var(--color-neutral-600)]">Loading claims...</p>}
      {!pending && failed.length === 0 && rows.length === 0 && (
        <p className="text-sm text-[var(--color-neutral-600)]">No claims in other departments yet.</p>
      )}
    </div>
  );
}
