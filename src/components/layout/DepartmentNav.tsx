'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileText, Plus, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { useUIStore } from '@/stores/ui-store';
import { Button } from '@/components/ui/button';
import { NewNonMotorClaimDialog } from '@/components/non-motor/NewNonMotorClaimDialog';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { availableDepartments, DEPARTMENTS } from '@/lib/non-motor/departments';
import { useRights } from '@/hooks/useRights';
import { confirmLeave } from '@/lib/navigation/places';
import { cn } from '@/lib/utils';
import type { Department } from '@/types/non-motor';
import type { NavItem } from './sidebar';

const itemClass = (active: boolean, collapsed: boolean) =>
  cn(
    'w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm relative transition-colors',
    collapsed && 'justify-center',
    active
      ? 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-900)] font-medium'
      : 'text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-900)]',
  );

const groupLabel = (text: string) => (
  <div
    className="px-3 pb-2 text-[9px] font-medium uppercase tracking-[0.25em] text-[var(--color-neutral-400)]"
    style={{ opacity: 0.6 }}
  >
    {text}
  </div>
);

interface Props {
  dept: Department;
  /** Firm and Settings items already filtered by the same rules as the motor list. */
  items: NavItem[];
  collapsed: boolean;
}

/** Sidebar body on department pages: New claim, Firm/Settings links, and the open claim's views. */
export function DepartmentNav({ dept, items, collapsed }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const uid = useAuthStore((s) => s.activeWorkspaceUid);
  const { seesEarnings, modules } = useRights();
  const enabled = useProfileStore((s) => s.profile.enabledDepartments);
  // ponytail: admin-only while the owner tries Claim Check; drop isAdmin to release it to everyone.
  const claimCheck = useProfileStore((s) => s.profile.isAdmin === true) && dept === 'marine';
  // Firestore rules don't check modules for nonMotorClaims, so this is the gate.
  const allowed = availableDepartments(enabled, modules).includes(dept);
  const [creating, setCreating] = useState(false);

  const claimId = params?.get('claim') ?? null;
  const tab = params?.get('tab') ?? null;
  // Claims and Invoices are this department's own pages, so they can be the current one.
  const isCurrent = (id: string) => (id === 'dashboard' ? !claimId && !tab : id === 'invoices' && tab === 'invoices' && !claimId);

  const closeDrawer = () => useUIStore.getState().setSidebarMobileOpen(false);
  const startClaim = () => {
    if (!uid) {
      toast.error('Sign in to start a claim');
      return;
    }
    if (!confirmLeave()) return;
    closeDrawer();
    setCreating(true);
  };
  const go = (item: NavItem) => {
    if (!confirmLeave()) return;
    closeDrawer();
    router.push(
      item.id === 'dashboard' ? `/w/${dept}/` : item.id === 'invoices' ? `/w/${dept}/?tab=invoices` : `/?tab=${item.id}`,
    );
  };
  const views = [
    { id: 'report', label: 'Report', Icon: FileText },
    ...(seesEarnings ? [{ id: 'fee', label: 'Fee bill', Icon: Receipt }] : []),
    ...(claimCheck ? [{ id: 'check', label: 'Claim Check', Icon: FileText }] : []),
  ];
  const viewParam = params?.get('view');
  const view = viewParam === 'fee' && seesEarnings ? 'fee' : viewParam === 'check' && claimCheck ? 'check' : 'report'; // the view actually shown

  const section = (group: NavItem['group'], title?: string) => {
    const list = items.filter((i) => i.group === group);
    if (!list.length) return null;
    return (
      <div key={group}>
        {title && !collapsed && groupLabel(title)}
        <div className="space-y-0.5">
          {list.map((item) => (
            <button
              key={item.id}
              onClick={() => go(item)}
              title={item.tooltip || item.label}
              aria-current={isCurrent(item.id) ? 'page' : undefined}
              className={itemClass(isCurrent(item.id), collapsed)}
            >
              <span>{item.icon}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      {allowed && (
        <div className={cn('flex gap-2 px-4 py-4 border-b border-[var(--color-neutral-100)]', collapsed && 'flex-col items-center')}>
          <Button onClick={startClaim} title="New claim" className="flex-1 justify-center gap-2">
            <Plus size={14} />
            {!collapsed && 'New claim'}
          </Button>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
        {section('main', DEPARTMENTS[dept].label.toUpperCase())}
        {claimId && allowed && (
          <div>
            {!collapsed && groupLabel('This claim')}
            <div className="space-y-0.5">
              {views.map((v) => (
                <button
                  key={v.id}
                  onClick={() => {
                    closeDrawer();
                    router.replace(`/w/${dept}/?claim=${claimId}&view=${v.id}`);
                  }}
                  aria-current={view === v.id ? 'page' : undefined}
                  aria-label={collapsed ? v.label : undefined}
                  title={v.label}
                  className={itemClass(view === v.id, collapsed)}
                >
                  <v.Icon size={15} className="shrink-0" />
                  {!collapsed && <span className="truncate">{v.label}</span>}
                </button>
              ))}
            </div>
          </div>
        )}
        {section('settings', 'SETTINGS')}
      </nav>
      {/* Portal: the sidebar's translate makes it the containing block for fixed overlays. */}
      {creating && uid && typeof document !== 'undefined' && createPortal(
        <NewNonMotorClaimDialog
          uid={uid}
          dept={dept}
          onClose={() => setCreating(false)}
          onCreated={(c) => {
            setCreating(false);
            router.push(`/w/${dept}/?claim=${c.id}`);
          }}
        />,
        document.body,
      )}
    </>
  );
}
