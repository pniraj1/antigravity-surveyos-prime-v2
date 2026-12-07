'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import { useRights } from '@/hooks/useRights';
import { useProfileStore } from '@/stores/profile-store';
import { availableDepartments, DEPARTMENTS } from '@/lib/non-motor/departments';
import { listNonMotorClaims } from '@/lib/non-motor/repo';
import { Sidebar, MobileMenuButton, shouldHideFees } from '@/components/layout/sidebar';
import { HelpDialog } from '@/components/onboarding/HelpDialog';
import { NewNonMotorClaimDialog } from './NewNonMotorClaimDialog';
import { ClaimEditor } from './ClaimEditor';
import { Button } from '@/components/ui/button';
import type { Department, NonMotorClaim } from '@/types/non-motor';

const InvoicesTab = dynamic(() => import('@/components/tabs/InvoicesTab').then((m) => ({ default: m.InvoicesTab })), { ssr: false });

function WorkspaceBody({ dept }: { dept: Department }) {
  const router = useRouter();
  const params = useSearchParams();
  const claimId = params.get('claim');
  const { isAuthenticated, loading } = useAuthStore();
  const uid = useAuthStore((s) => s.activeWorkspaceUid); // the firm's workspace, so staff share claims
  const enabled = useProfileStore((s) => s.profile.enabledDepartments);
  const [claims, setClaims] = useState<NonMotorClaim[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const { modules, seesEarnings } = useRights();
  const isTeamMember = useAuthStore((s) => s.isTeamMember);
  const showInvoices = params.get('tab') === 'invoices' && !claimId && modules.includes('invoicing') && !shouldHideFees(isTeamMember, !seesEarnings);
  const info = DEPARTMENTS[dept];
  const allowed = availableDepartments(enabled, modules).includes(dept);
  const outsidePlan = info.available && !modules.includes(dept);

  useEffect(() => {
    if (!loading && !isAuthenticated) router.replace('/');
  }, [loading, isAuthenticated, router]);

  const load = useCallback(() => {
    if (!uid) return;
    setFailed(false);
    listNonMotorClaims(uid, dept).then(setClaims, () => setFailed(true));
  }, [uid, dept]);
  useEffect(() => {
    if (allowed && !claimId && !showInvoices) load(); // reload when returning from a claim
  }, [allowed, claimId, showInvoices, load]);

  if (loading || !isAuthenticated || !uid) return <p className="p-8 text-sm text-[var(--color-neutral-600)]">Loading...</p>;

  if (!allowed) {
    return (
      <div className="mx-auto max-w-md space-y-3 p-8 text-center">
        <p className="text-sm text-[var(--color-neutral-900)]">
          {outsidePlan ? `${info.label} is not part of your plan.` : info.available ? `Turn ${info.label} on in Profile to use this workspace.` : `${info.label} is coming soon.`}
        </p>
        <Link href="/" className="text-sm text-primary underline">Back to Claims</Link>
      </div>
    );
  }

  if (claimId && uid) {
    return <ClaimEditor key={claimId} uid={uid} claimId={claimId} dept={dept} backHref={`/w/${dept}/`} backLabel={`Back to ${info.label} claims`} />;
  }

  if (showInvoices) return <InvoicesTab key={dept} place={dept} />;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center justify-between p-4 sm:p-6">
        <h1 className="text-lg font-medium tracking-tight text-[var(--color-neutral-900)]">{info.label} claims</h1>
        <Button onClick={() => setCreating(true)} className="gap-2"><Plus size={14} />New claim</Button>
      </div>
      <div className="px-4 pb-8 sm:px-6">
        {failed ? (
          <p className="text-sm text-[var(--color-status-danger)]">
            Could not load claims. <button className="underline" onClick={load}>Retry</button>
          </p>
        ) : claims === null ? (
          <p className="text-sm text-[var(--color-neutral-600)]">Loading claims...</p>
        ) : claims.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--color-neutral-200)] p-8 text-center text-sm text-[var(--color-neutral-600)]">
            No {info.label} claims yet. Use New claim to start one.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-neutral-100)] rounded-lg border border-[var(--color-neutral-200)] bg-white">
            {claims.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/w/${dept}/?claim=${c.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-[var(--color-neutral-50)]"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--color-neutral-900)]">{c.insuredName || 'Untitled'}</span>
                  <span className="text-xs text-[var(--color-neutral-600)]">{c.insurerName}</span>
                  <span className="font-mono text-xs text-[var(--color-neutral-600)]">{c.ourRef}</span>
                  <span className="rounded-full bg-[var(--color-neutral-100)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-widest text-[var(--color-neutral-600)]">{c.ending}</span>
                  <span className="text-xs text-[var(--color-neutral-400)]">{new Date(c.updatedAt).toLocaleDateString('en-IN')}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {creating && uid && (
        <NewNonMotorClaimDialog
          uid={uid}
          dept={dept}
          onClose={() => setCreating(false)}
          onCreated={(c) => router.push(`/w/${dept}/?claim=${c.id}`)}
        />
      )}
    </div>
  );
}

function WorkspaceInner({ dept }: { dept: Department }) {
  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar current={dept} />
      <MobileMenuButton alwaysShow />
      {/* max-lg:pt-14 keeps page headers clear of the fixed phone menu button. */}
      <main className="flex-1 overflow-y-auto bg-background max-lg:pt-14">
        <WorkspaceBody dept={dept} />
      </main>
      <HelpDialog department />
    </div>
  );
}

export function Workspace({ dept }: { dept: Department }) {
  return (
    <Suspense fallback={null}>
      <WorkspaceInner dept={dept} />
    </Suspense>
  );
}
