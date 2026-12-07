'use client';

import { useUIStore, type AppTab } from '@/stores/ui-store';
import { useProfileStore } from '@/stores/profile-store';
import { useClaimStore } from '@/stores/claim-store';
import { useExtractionStore } from '@/stores/extraction-store';
import { getConflictFields } from '@/lib/ai/reconciliation';
import { isNavItemVisible } from '@/lib/navigation/visible-nav';
import {
  LayoutDashboard,
  Banknote,
  ReceiptText,
  FileText,
  ScanSearch,
  ClipboardList,
  ClipboardCheck,
  Calculator,
  Printer,
  Camera,
  Receipt,
  RotateCcw,
  User,
  Plus,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  Menu,
  Wifi,
  WifiOff,
  Cloud,
  LogIn,
  LogOut,
  Shield,
  ShieldCheck,
  CarFront,
  Archive,
  HelpCircle,
} from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { useAuthStore } from '@/stores/auth-store';
import { signInWithGoogle, signOutUser } from '@/lib/firebase/auth';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { claimProgress, tabMarks } from '@/lib/claims/progress';
import { SidebarClaimProgress } from './SidebarClaimProgress';
import { DepartmentPicker } from '@/components/layout/DepartmentPicker';
import { DepartmentNav } from '@/components/layout/DepartmentNav';
import { confirmLeave } from '@/lib/navigation/places';
import type { Department } from '@/types/non-motor';
import { useRights } from '@/hooks/useRights';

export interface NavItem {
  id: AppTab;
  label: string;
  icon: React.ReactNode;
  group: 'main' | 'claim' | 'output' | 'settings';
  requiresClaim?: boolean;
  /** When true, only users with profile.isAdmin see this item. */
  adminOnly?: boolean;
  tooltip?: string;
  subtitle?: string;
}

export function shouldHideFees(isTeamMember: boolean, hideEarnings: boolean | undefined): boolean {
  return isTeamMember && hideEarnings === true;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Claims', icon: <LayoutDashboard size={17} />, group: 'main' },
  {
    id: 'payment-reconciliation',
    label: 'Payment Reconciliation',
    icon: <Banknote size={17} />,
    group: 'main',
    requiresClaim: false,
  },
  { id: 'invoices', label: 'Invoices', icon: <ReceiptText size={17} />, group: 'main', requiresClaim: false },
  { id: 'documents', label: 'Documents', icon: <FileText size={17} />, group: 'claim', requiresClaim: true },
  { id: 'review', label: 'AI Review', icon: <ScanSearch size={17} />, group: 'claim', requiresClaim: true },
  { id: 'details', label: 'Claim Details', icon: <ClipboardList size={17} />, group: 'claim', requiresClaim: true },
  { id: 'valuation',   label: 'Valuation',     icon: <CarFront size={17} />,   group: 'claim',   requiresClaim: true },
  { id: 'assessment', label: 'Assessment', icon: <Calculator size={17} />, group: 'claim', requiresClaim: true },
  { id: 'bill-check',    label: 'Bill Check',     icon: <ClipboardCheck size={17} />, group: 'claim', requiresClaim: true },
  { id: 'reinspection',label: 'Reinspection',  icon: <RotateCcw size={17} />,  group: 'claim',   requiresClaim: true },
  { id: 'reports',        label: 'Report Center',  icon: <Printer size={17} />,        group: 'output', requiresClaim: true },
  { id: 'photos',      label: 'Photo Sheet',    icon: <Camera size={17} />,     group: 'output',   requiresClaim: true },
  { id: 'fees',        label: 'Fee bill', icon: <Receipt size={17} />,    group: 'output',   requiresClaim: true },
  { id: 'insured-report', label: 'Insured Report', icon: <FileText size={17} />,       group: 'output', requiresClaim: true, adminOnly: true },
  { id: 'profile', label: 'Profile', icon: <User size={17} />, group: 'settings' },
  {
    id: 'cloud-vault',
    label: 'Cloud Vault',
    subtitle: 'Cloud Text Sync',
    tooltip: 'View, download, or restore claim text synced to your SurveyOS cloud account',
    icon: <Cloud size={17} />,
    group: 'settings',
  },
  {
    id: 'recovered-claims',
    label: 'Recovered',
    subtitle: 'Emergency Cache',
    tooltip: 'Local emergency cache — find autosaved claims if browser closed unexpectedly',
    icon: <Archive size={17} />,
    group: 'settings',
  },
  { id: 'admin', label: 'Admin Panel', icon: <ShieldCheck size={17} />, group: 'settings', adminOnly: true },
];

const GROUP_LABELS: Record<string, string> = {
  main: 'FIRM',
  claim: 'CLAIM WORKFLOW',
  output: 'DELIVERABLES',
  settings: 'SETTINGS',
};

/** Bell on department pages: "Open Profile" goes to the motor shell's Profile tab. */
function DepartmentBell() {
  const router = useRouter();
  return (
    <NotificationBell
      onOpenProfile={() => {
        if (!confirmLeave()) return;
        useUIStore.getState().setSidebarMobileOpen(false);
        router.push('/?tab=profile');
      }}
    />
  );
}

/** Extractions the surveyor has already been nudged about, so the prompt
 *  fires once per document rather than on every navigation attempt. */
const nudgedJobs = new Set<string>();

export function Sidebar({ current = 'motor' }: { current?: 'motor' | Department }) {
  const [mounted, setMounted] = useState(false);
  const { activeTab, setActiveTab, sidebarCollapsed, sidebarMobileOpen, toggleSidebar, isOnline, isDriveConnected, driveEmail } = useUIStore();
  const { setNewClaimDialogOpen, setClaimsListOpen } = useUIStore();
  const { getInitials } = useProfileStore();
  const profile = (typeof useProfileStore?.getState === 'function' ? useProfileStore.getState().profile : null) ?? useProfileStore().profile;
  const { currentClaim } = useClaimStore();
  const { user, isAuthenticated } = useAuthStore();
  const isTeamMember = typeof useAuthStore?.getState === 'function' ? useAuthStore.getState().isTeamMember : false;

  const rights = useRights();
  const hideEarnings = !rights.seesEarnings;

  useEffect(() => { setMounted(true); }, []);

  const hasClaim = !!currentClaim;
  const conflictsCount = currentClaim ? getConflictFields(currentClaim).length : 0;
  const marks = currentClaim ? tabMarks(claimProgress(currentClaim)) : {};
  const groups = ['main', 'claim', 'output', 'settings'] as const;
  const isDept = current !== 'motor';
  const hasMotor = rights.modules.includes('motor');
  // Department pages show only Firm and Settings, filtered exactly like the motor list below.
  const deptItems = NAV_ITEMS.filter((item) => {
    if (item.group !== 'main' && item.group !== 'settings') return false;
    if (item.id === 'payment-reconciliation') return false; // motor-only page
    if ((item.id === 'fees' || item.id === 'invoices') && shouldHideFees(isTeamMember, hideEarnings)) return false;
    if (item.id === 'invoices' && !rights.modules.includes('invoicing')) return false;
    if (item.adminOnly && !profile.isAdmin) return false;
    return isNavItemVisible(item.id, undefined);
  });

  const handleTabChange = (targetTab: AppTab) => {
    // Landing page is a separate route
    if ((targetTab as string) === 'landing') {
      window.location.href = '/landing';
      return;
    }

    // Show a soft warning if navigating away with unresolved AI conflicts
    if (activeTab === 'documents' && currentClaim) {
      const conflicts = getConflictFields(currentClaim);
      if (conflicts.length > 0) {
        useUIStore.getState().setSidebarMobileOpen(false); // Close mobile menu if open
        toast.warning(`You have ${conflicts.length} unresolved AI data discrepancies that need attention.`);
        // Note: No return statement here, so it allows navigation (soft block)
      }
    }

    // ── Soft nudge while a document is being read ─────────────────────────
    // Leaving is SAFE — extraction state lives in a store outside the tab
    // subtree, so the result comes back regardless. The copy says so rather
    // than manufacturing urgency the system no longer has; a nudge that lied
    // would be discovered within a day.
    //
    // Its value is making the invisible work visible at the moment the
    // surveyor walks away from it, plus a beat to reconsider when the
    // remaining wait is trivially short.
    //
    // Fires at most ONCE per extraction, which caps the nagging without
    // needing a preference toggle — a surveyor doing twenty claims a day is
    // told once per document, then left alone.
    const running = Object.entries(useExtractionStore.getState().jobs)
      .find(([, j]) => j.status === 'processing');
    if (running && !nudgedJobs.has(`${running[0]}:${running[1].startedAt}`)) {
      const [docKey, job] = running;
      nudgedJobs.add(`${docKey}:${job.startedAt}`);
      useUIStore.getState().setSidebarMobileOpen(false);
      const where = job.pagesTotal > 0
        ? ` — page ${job.pagesDone} of ${job.pagesTotal}`
        : '';
      toast(`Still reading ${docKey.toUpperCase()}${where}`, {
        description: 'You can switch tabs; the result will come back to you.',
        duration: 8000,
        action: { label: 'Switch anyway', onClick: () => setActiveTab(targetTab) },
        cancel: { label: 'Stay here', onClick: () => {} },
      });
      return; // hold navigation until they choose
    }

    if (targetTab === 'dashboard') {
      // Batch both state updates synchronously so React processes them in a
      // single render cycle. This minimises the window between closeClaim()
      // clearing the store and setActiveTab() switching the view, which
      // previously allowed useRouteSync Effect 1 to race and reload the claim.
      useClaimStore.getState().closeClaim();
      setActiveTab('dashboard');
      return;
    }

    setActiveTab(targetTab);
  };

  return (
    <>
      {/* Mobile overlay */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
        style={{ display: sidebarMobileOpen ? 'block' : 'none' }}
        onClick={() => useUIStore.getState().setSidebarMobileOpen(false)}
      />

      <aside
        className={`
          fixed top-0 left-0 z-50 h-full flex flex-col
          transition-[transform,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]
          bg-white border-r border-[var(--color-neutral-200)]
          ${sidebarCollapsed ? 'w-[64px]' : 'w-[258px]'}
          ${sidebarMobileOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:relative lg:translate-x-0
        `}
      >
        <DepartmentPicker current={current} onBeforeLeave={confirmLeave} />

        {/* ─── Brand Header ──────────────────────────────── */}
        <div
          className="flex items-center gap-3 px-4 py-5 border-b border-[var(--color-neutral-100)]"
        >
          {/* Logo mark */}
          <div
            className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center font-medium text-sm shadow-sm bg-[var(--color-neutral-900)] text-primary"
          >
            {isAuthenticated && user
              ? <img src={user.photoURL || ''} alt="" className="w-full h-full object-cover rounded-lg" />
              : <Shield size={16} />
            }
          </div>

          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium tracking-tight text-[var(--color-neutral-900)]" style={{ letterSpacing: '-0.01em' }}>
                {isAuthenticated && user ? user.displayName : (profile.name || 'SurveyOS')}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="text-[10px] font-medium uppercase tracking-widest text-primary" style={{ opacity: 0.9 }}>
                  {isAuthenticated && user ? 'Surveyor' : 'V2 · Executive'}
                </div>
                <span
                  className="text-[8px] font-medium font-mono px-1 py-0.5 rounded bg-[var(--color-neutral-100)] text-[var(--color-neutral-400)]"
                  style={{ letterSpacing: '0.05em' }}
                  title="Deployed build version"
                >
                  v{process.env.NEXT_PUBLIC_APP_VERSION}
                </span>
              </div>
            </div>
          )}

          {!sidebarCollapsed && (isDept ? <DepartmentBell /> : <NotificationBell />)}

          <button
            onClick={toggleSidebar}
            className="hidden lg:flex items-center justify-center w-6 h-6 rounded-md transition-colors text-[var(--color-neutral-400)] hover:text-[var(--color-neutral-900)]"
          >
            {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        {isDept ? (
          <DepartmentNav dept={current} items={deptItems} collapsed={sidebarCollapsed} />
        ) : (<>
        {/* ─── Quick Actions ────────────────────────────── */}
        {hasMotor && <div
          className={`flex gap-2 px-4 py-4 border-b border-[var(--color-neutral-100)] ${sidebarCollapsed ? 'flex-col items-center' : ''}`}
        >
          <Button
            onClick={() => setNewClaimDialogOpen(true)}
            title="New claim"
            className="flex-1 justify-center gap-2"
          >
            <Plus size={14} />
            {!sidebarCollapsed && 'New claim'}
          </Button>
          {!sidebarCollapsed && (
            <button
              onClick={() => { handleTabChange('dashboard'); setClaimsListOpen(true); }}
              title="Open claim"
              className="flex items-center justify-center w-9 h-9 rounded-lg transition-colors border border-[var(--color-neutral-200)] text-[var(--color-neutral-400)] hover:border-[var(--color-neutral-900)] hover:text-[var(--color-neutral-900)]"
            >
              <FolderOpen size={16} />
            </button>
          )}
        </div>}

        {/* ─── Active Claim Badge ───────────────────────── */}
        {hasMotor && hasClaim && !sidebarCollapsed && (
          <div
            className="mx-4 mt-4 px-4 py-3 rounded-lg relative overflow-hidden bg-[var(--color-neutral-50)] border border-[var(--color-neutral-200)]"
          >
            <div
              className="absolute top-0 left-0 w-[3px] h-full rounded-r-full bg-primary"
            />
            <div className="text-[9px] font-medium uppercase tracking-[0.2em] pl-1 text-[var(--color-neutral-400)]">
              {currentClaim.surveyType} Survey
            </div>
            <div className="text-sm font-medium truncate mt-0.5 pl-1 text-[var(--color-neutral-900)]">
              {currentClaim.vehicle.registrationNumber || currentClaim.reportNo || 'New claim'}
            </div>
            <SidebarClaimProgress claim={currentClaim} />
          </div>
        )}

        {/* ─── Navigation ──────────────────────────────── */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
          {groups.map((group) => {
            const items = NAV_ITEMS.filter((item) => {
              if (item.group !== group) return false;
              if (!hasMotor && (group === 'claim' || group === 'output' || item.id === 'payment-reconciliation')) return false;
              if ((item.id === 'fees' || item.id === 'payment-reconciliation' || item.id === 'invoices') && shouldHideFees(isTeamMember, hideEarnings)) return false;
              if (item.id === 'invoices' && !rights.modules.includes('invoicing')) return false;
              return isNavItemVisible(item.id, currentClaim?.surveyType);
            });

            if (!items.length) return null;

            return (
              <div key={group}>
                {GROUP_LABELS[group] && !sidebarCollapsed && (
                  <div
                    className="px-3 pb-2 text-[9px] font-medium uppercase tracking-[0.25em] text-[var(--color-neutral-400)]"
                    style={{ opacity: 0.6 }}
                  >
                    {GROUP_LABELS[group]}
                  </div>
                )}
                {group === 'claim' && !hasClaim && !sidebarCollapsed && (
                  <div className="px-3 pb-2 text-[11px] text-[var(--color-neutral-400)]">
                    Open or create a claim to use these
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    // Hide admin-only tabs from non-admin users
                    if (item.adminOnly && !profile.isAdmin) return null;

                    const disabled = item.requiresClaim && !hasClaim;
                    const isActive = activeTab === item.id;

                    return (
                      <button
                        key={item.id}
                        data-tour={item.id === 'profile' ? 'nav-profile' : undefined}
                        onClick={() => !disabled && handleTabChange(item.id)}
                        disabled={disabled}
                        title={
                          disabled
                            ? sidebarCollapsed ? `${item.label} — open or create a claim first` : 'Open or create a claim first'
                            : (item.tooltip || item.label)
                        }
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm relative transition-colors',
                          sidebarCollapsed ? 'justify-center' : '',
                          isActive
                            ? 'bg-[var(--color-neutral-100)] text-[var(--color-neutral-900)] font-medium'
                            : disabled
                              ? 'text-[var(--color-neutral-200)] cursor-not-allowed'
                              : 'text-[var(--color-neutral-600)] hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-900)]'
                        )}
                      >
                        {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[55%] w-[3px] rounded-r-full bg-primary" />}
                        <span className={isActive ? 'text-primary' : ''}>{item.icon}</span>
                        {!sidebarCollapsed && (
                          <div className="flex-1 flex items-center justify-between min-w-0 pr-1">
                            <div className="flex flex-col min-w-0">
                              <span className="truncate">{item.label}</span>
                              {item.subtitle && (
                                <span className="text-[9px] text-muted-foreground/70 font-normal truncate">
                                  {item.subtitle}
                                </span>
                              )}
                            </div>
                            {item.id === 'review' && conflictsCount > 0 && (
                              <span
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded-full font-medium"
                                style={{ background: 'var(--color-status-warning-tint)', color: 'var(--color-status-warning)' }}
                              >
                                {conflictsCount}
                              </span>
                            )}
                            {marks[item.id] === 'done' && (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">✓</span>
                            )}
                            {marks[item.id] === 'next' && (
                              <span
                                title="Next step"
                                className="h-2 w-2 rounded-full"
                                style={{ background: 'var(--color-status-warning)' }}
                              />
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        </>)}

        {/* ─── Footer: Auth + Status ────────────────────── */}
        <div
          className="p-4 space-y-3 border-t border-[var(--color-neutral-100)]"
        >
          {isAuthenticated ? (
            user?.email === 'pniraj.india@gmail.com' ? (
              <div
                className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg text-xs font-medium transition-colors opacity-50 cursor-not-allowed ${sidebarCollapsed ? 'justify-center' : ''}`}
                style={{ color: 'var(--color-neutral-900)' }}
                title="Admin session permanently active"
              >
                <ShieldCheck size={15} className="text-primary" />
                {!sidebarCollapsed && 'Admin active'}
              </div>
            ) : (
              <button
                onClick={() => { if (!confirmLeave()) return; signOutUser(); toast.success('Signed out'); }}
                className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg text-xs font-medium transition-colors text-[var(--color-status-danger)] hover:bg-[var(--color-status-danger-tint)] ${sidebarCollapsed ? 'justify-center' : ''}`}
                title="Sign out"
              >
                <LogOut size={15} />
                {!sidebarCollapsed && 'Sign out'}
              </button>
            )
          ) : (
            <button
              onClick={async () => {
                try { await signInWithGoogle(); toast.success('Signed in'); }
                catch { toast.error('Sign in failed'); }
              }}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg text-xs font-medium transition-colors bg-[var(--color-neutral-50)] text-[var(--color-neutral-900)] border border-[var(--color-neutral-200)] hover:bg-[var(--color-neutral-100)] ${sidebarCollapsed ? 'justify-center' : ''}`}
              title="Sign in"
            >
              <LogIn size={15} className="text-primary" />
              {!sidebarCollapsed && 'Sign in with Google'}
            </button>
          )}

          {mounted && !sidebarCollapsed && (
            <div className="space-y-2 pt-2 border-t border-[var(--color-neutral-100)]">
              <div className={`flex items-center gap-2 text-[10px] font-medium uppercase tracking-widest ${isOnline ? 'text-emerald-600' : 'text-amber-600'}`}>
                {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                {isOnline ? (isAuthenticated ? 'Cloud linked' : 'Online · Guest') : 'Offline · Local'}
              </div>
              <div className={`flex items-center gap-2 text-[10px] font-medium ${isDriveConnected ? 'text-primary' : 'text-[var(--color-neutral-400)]'}`}>
                <Cloud size={12} />
                {isDriveConnected ? driveEmail : 'Drive unlinked'}
              </div>
              <button
                type="button"
                onClick={() => useUIStore.getState().setHelpDialogOpen(true)}
                className="flex items-center gap-2 w-full px-2 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <HelpCircle size={14} className="text-primary" />
                <span>Help & Guide</span>
              </button>
              {/* The privacy notice has to stay reachable from inside the app,
                  not only from the marketing footer a signed-in surveyor never
                  sees again after registering. */}
              <div className="flex items-center gap-2 text-[10px] font-medium text-[var(--color-neutral-400)] pt-1">
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">Privacy</a>
                <span aria-hidden="true">·</span>
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">Terms</a>
              </div>
            </div>
          )}
          {mounted && sidebarCollapsed && (
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => useUIStore.getState().setHelpDialogOpen(true)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title="Help & Guide"
                aria-label="Help & Guide"
              >
                <HelpCircle size={15} className="text-primary" />
              </button>
              {isOnline ? <Wifi size={13} className="text-emerald-400" /> : <WifiOff size={13} className="text-amber-400" />}
              <Cloud size={13} className={isDriveConnected ? 'text-primary' : 'text-[var(--color-neutral-200)]'} />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

/** `alwaysShow`: department pages have no motor bottom bar, so the button is their only way to the menu. */
export function MobileMenuButton({ alwaysShow = false }: { alwaysShow?: boolean } = {}) {
  // With a claim open, phones use the bottom bar's "More" instead; the floating
  // button would sit on top of the claim header.
  const hasClaim = useClaimStore((s) => !!s.currentClaim) && !alwaysShow;
  return (
    <button
      aria-label="Open menu"
      className={cn('lg:hidden fixed top-3 left-3 z-50 p-2.5 rounded-lg shadow-lg bg-[var(--color-neutral-900)] text-white', hasClaim && 'max-md:hidden')}
      onClick={() => useUIStore.getState().setSidebarMobileOpen(true)}
    >
      <Menu size={18} />
    </button>
  );
}
