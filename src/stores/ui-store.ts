// ═══════════════════════════════════════════════════════════
// UI STATE STORE — Zustand
// Tab navigation, sidebar, and global UI state
// Replaces: switchTab(), sidebar toggle from legacy
// ═══════════════════════════════════════════════════════════

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ScanDriveFolderItem } from '@/lib/scan-import/drive-notes';
import type { Place } from '@/lib/navigation/places';

export type AppTab =
  | 'dashboard'
  | 'payment-reconciliation'
  | 'invoices'
  | 'documents'
  | 'review'
  | 'details'
  | 'assessment'
  | 'reports'
  | 'insured-report'
  | 'bill-check'
  | 'photos'
  | 'fees'
  | 'reinspection'
  | 'valuation'
  | 'profile'
  | 'learning'
  | 'admin'
  | 'cloud-vault'
  | 'recovered-claims';

/** First-run setup wizard step; 0 = welcome. */
export type SetupStep = 0 | 1 | 2 | 3;

interface UIState {
  // ─── Onboarding (not persisted) ─────────────────────
  loginSyncDone: boolean;
  setLoginSyncDone: (v: boolean) => void;
  setupStep: SetupStep | null;
  setSetupStep: (s: SetupStep | null) => void;

  // ─── Navigation ─────────────────────────────────────
  activeTab: AppTab;
  previousTab: AppTab | null;
  sidebarCollapsed: boolean;
  sidebarMobileOpen: boolean;
  currentClaimId: string | null;

  // ─── Workspace ──────────────────────────────────────
  isNewClaimDialogOpen: boolean;
  /** Phone folder picked in New claim; the import consumes it once the claim opens. Not persisted. */
  pendingPhoneFolder: { claimId: string; folder: ScanDriveFolderItem } | null;
  isClaimsListOpen: boolean;
  isHelpDialogOpen: boolean;
  /** A non-motor claim has unsaved edits. Not persisted. */
  nonMotorDirty: boolean;
  /** Where the surveyor last chose to work; the app lands there. Persisted. */
  lastPlace: Place;

  // ─── Connection Status ──────────────────────────────
  isOnline: boolean;
  isDriveConnected: boolean;
  driveEmail: string;

  // ─── Save Status ────────────────────────────────────
  // 'queued' = will retry and succeed. 'error' = the save was REFUSED and will
  // not retry on its own; the surveyor must act. Never conflate the two.
  // 'unsynced' = saved to IndexedDB but not yet pushed to Cloud Vault — set only
  // by useAutoSave after a prior 'saved', cleared by the next cloud push milestone.
  saveStatus: 'idle' | 'saving' | 'saved' | 'unsynced' | 'queued' | 'error';

  // ─── AI Provider Health ──────────────────────────────
  aiProviderHealth: {
    gemini: 'ok' | 'rate-limited' | 'error' | 'unknown';
    groq:   'ok' | 'rate-limited' | 'error' | 'unknown';
  };
  // Live model list fetched from Gemini API — null = not fetched yet
  availableGeminiModels: Array<{ id: string; label: string; note: string }> | null;

  // ─── Actions ────────────────────────────────────────
  setActiveTab: (tab: AppTab) => void;
  toggleSidebar: () => void;
  setSidebarMobileOpen: (open: boolean) => void;
  setNewClaimDialogOpen: (open: boolean) => void;
  setPendingPhoneFolder: (v: UIState['pendingPhoneFolder']) => void;
  setClaimsListOpen: (open: boolean) => void;
  setHelpDialogOpen: (open: boolean) => void;
  setNonMotorDirty: (v: boolean) => void;
  setLastPlace: (p: Place) => void;
  setOnline: (online: boolean) => void;
  setDriveConnected: (connected: boolean, email?: string) => void;
  setSaveStatus: (status: UIState['saveStatus']) => void;
  setCurrentClaimId: (id: string | null) => void;
  setAIProviderHealth: (provider: 'gemini' | 'groq', status: 'ok' | 'rate-limited' | 'error' | 'unknown') => void;
  setAvailableGeminiModels: (models: Array<{ id: string; label: string; note: string }>) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      loginSyncDone: false,
      setLoginSyncDone: (v) => set({ loginSyncDone: v }),
      setupStep: null,
      setSetupStep: (s) => set({ setupStep: s }),
      activeTab: 'dashboard',
      previousTab: null,
      sidebarCollapsed: false,
      sidebarMobileOpen: false,
      currentClaimId: null,
      isNewClaimDialogOpen: false,
      pendingPhoneFolder: null,
      isClaimsListOpen: false,
      isHelpDialogOpen: false,
      nonMotorDirty: false,
      lastPlace: 'all',
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      isDriveConnected: false,
      driveEmail: '',
      saveStatus: 'idle',
      aiProviderHealth: { gemini: 'unknown', groq: 'unknown' },
      availableGeminiModels: null,

      setActiveTab: (tab) => {
        set((state) => ({
          activeTab: tab,
          previousTab: state.activeTab,
          sidebarMobileOpen: false, // auto-close on mobile
        }));
      },

      toggleSidebar: () => {
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
      },

      setSidebarMobileOpen: (open) => set({ sidebarMobileOpen: open }),

      setNewClaimDialogOpen: (open) => set({ isNewClaimDialogOpen: open }),

      setPendingPhoneFolder: (v) => set({ pendingPhoneFolder: v }),

      setClaimsListOpen: (open) => set({ isClaimsListOpen: open }),

      setHelpDialogOpen: (open) => set({ isHelpDialogOpen: open }),

      setNonMotorDirty: (v) => set({ nonMotorDirty: v }),

      setLastPlace: (p) => set({ lastPlace: p }),

      setOnline: (online) => set({ isOnline: online }),

      setDriveConnected: (connected, email = '') => {
        set({ isDriveConnected: connected, driveEmail: email });
      },

      setSaveStatus: (status) => set({ saveStatus: status }),

      setCurrentClaimId: (id) => set({ currentClaimId: id }),

      setAIProviderHealth: (provider, status) =>
        set((state) => ({
          aiProviderHealth: { ...state.aiProviderHealth, [provider]: status },
        })),

      setAvailableGeminiModels: (models) => set({ availableGeminiModels: models }),
    }),
    {
      name: 'surveyos-ui-storage',
      storage: createJSONStorage(() => localStorage),
      // Persist layout preferences and Drive connection state only.
      // activeTab is intentionally excluded — useRouteSync derives it from
      // the URL on every load, preventing stale tab rehydration loops.
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        currentClaimId: state.currentClaimId,
        isDriveConnected: state.isDriveConnected,
        driveEmail: state.driveEmail,
        lastPlace: state.lastPlace,
      }),
    }
  )
);
