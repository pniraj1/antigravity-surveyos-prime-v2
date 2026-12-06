// ═══════════════════════════════════════════════════════════
// AUTH STORE
// Manages Firebase Authentication state in Zustand
// ═══════════════════════════════════════════════════════════

import { create } from 'zustand';
import { type User } from 'firebase/auth';
import type { AppModule } from '@/lib/rights/rights';

/** Set when login is blocked because another device holds the live session. */
export interface SessionConflict {
  deviceHint: string;
}

export interface TeamAffiliation {
  firmOwnerUid: string;
  firmName: string;
  firmLicence: string;
  hideEarnings: boolean;
  modules?: AppModule[];
  canAssignInvoice?: boolean;
  canCancelInvoice?: boolean;
  seesEarnings?: boolean;
  ownerEmail: string;
  status?: 'invited' | 'active' | 'declined';
}

export interface ViewAsSurveyor {
  uid: string;
  name: string;
  licence?: string;
  email?: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  sessionConflict: SessionConflict | null;
  activeWorkspaceUid: string | null;
  isTeamMember: boolean;
  teamAffiliation: TeamAffiliation | null;
  viewAsSurveyor: ViewAsSurveyor | null;

  // Actions
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setSessionConflict: (conflict: SessionConflict | null) => void;
  setWorkspace: (workspaceUid: string | null, isTeamMember: boolean, affiliation?: TeamAffiliation | null) => void;
  setTeamAffiliationStatus: (status: 'invited' | 'active' | 'declined') => void;
  setViewAsSurveyor: (surveyor: ViewAsSurveyor | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  isAuthenticated: false,
  sessionConflict: null,
  activeWorkspaceUid: null,
  isTeamMember: false,
  teamAffiliation: null,
  viewAsSurveyor: null,

  setUser: (user) => set({
    user,
    isAuthenticated: !!user,
    loading: false
  }),

  setLoading: (loading) => set({ loading }),

  setSessionConflict: (conflict) => set({ sessionConflict: conflict }),

  setWorkspace: (workspaceUid, isTeamMember, affiliation = null) => set({
    activeWorkspaceUid: workspaceUid,
    isTeamMember,
    teamAffiliation: affiliation ?? null,
  }),

  setTeamAffiliationStatus: (status) => set((state) => ({
    teamAffiliation: state.teamAffiliation ? { ...state.teamAffiliation, status } : null,
  })),

  setViewAsSurveyor: (surveyor) => set((state) => ({
    viewAsSurveyor: surveyor,
    activeWorkspaceUid: surveyor ? surveyor.uid : (state.user?.uid ?? null),
  })),
}));
