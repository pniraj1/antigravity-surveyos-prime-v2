// ═══════════════════════════════════════════════════════════
// SURVEYOR PROFILE STORE — Zustand + localStorage persistence
// Replaces: loadProfile() / saveProfile() from legacy
// ═══════════════════════════════════════════════════════════

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SurveyorProfile } from '@/types';
import { incrementReportNo } from '@/lib/numbering/next-number';

interface ProfileState {
  profile: SurveyorProfile;
  updateProfile: (updates: Partial<SurveyorProfile>) => void;
  getInitials: () => string;
  /**
   * Wipes all profile data on logout.
   * Called by resetAllState() in src/lib/auth/resetAllState.ts.
   * Clears both Zustand state and the persisted localStorage key so
   * the next surveyor who logs in sees a blank profile, not the previous
   * surveyor's name, signature, API keys, or bank details.
   */
  resetProfile: () => void;
}

export const DEFAULT_PROFILE: SurveyorProfile = {
  name: '',
  qualifications: '',
  licenceNumber: '',
  licenceExpiry: '',
  iiislaNumber: '',
  code: '',
  categories: 'MOTOR',
  mobile: '',
  email: '',
  address: '',
  city: '',
  state: '',
  gstNumber: '',
  bankName: '',
  bankAccount: '',
  bankIFSC: '',
  panNumber: '',
  aiProvider: 'gemini',
  // Multi-key arrays
  geminiApiKeys: [],
  groqApiKeys: [],
  nvidiaApiKeys: [],
  ollamaApiKeys: [],
  // Deprecated single-key fields (kept for migration)
  geminiApiKey: '',
  groqApiKey: '',
  googleClientId: '',
  surveyorId: '',
  subscriptionStatus: 'pending',
  subscriptionExpiry: null,
  isAdmin: false,
  trialStartDate: null,
  trialEndDate: null,
  lastPaymentDate: null,
  referralCode: '',
  referredBy: null,
  referralCount: 0,
  referralBonusDays: 0,
  signatureDataUrl: null,
  stampDataUrl: null,
  accessRequestSubmitted: false,
  irdaiLicence: '',
  spotSequence: 1,
  finalSequence: 1,
  feeSequence: 1,
  reportYear: new Date().getFullYear(),
  syncBridgeToken: '',
  syncConnectedAt: null,
  maxTeamSeats: 0,
  teamEmails: [],
  hideEarningsFromTeam: true,
};

/**
 * Migrates legacy single groqApiKey/geminiApiKey fields to the new arrays.
 * Called once when the store loads a persisted profile.
 */
function migrateProfile(profile: SurveyorProfile): SurveyorProfile {
  let updated = { ...profile };

  // Ensure arrays exist (profiles persisted before this version won't have them)
  if (!Array.isArray(updated.geminiApiKeys)) updated.geminiApiKeys = [];
  if (!Array.isArray(updated.groqApiKeys)) updated.groqApiKeys = [];
  if (!Array.isArray(updated.nvidiaApiKeys)) updated.nvidiaApiKeys = [];

  // Migrate single key → array if array is empty
  if (updated.geminiApiKey && updated.geminiApiKeys.length === 0) {
    updated.geminiApiKeys = [updated.geminiApiKey];
  }
  if (updated.groqApiKey && updated.groqApiKeys.length === 0) {
    updated.groqApiKeys = [updated.groqApiKey];
  }

  return updated;
}

// Moved to the pure numbering module; re-exported so existing callers keep working.
export { incrementReportNo };

export const useProfileStore = create<ProfileState>()(
  persist(
    (set, get) => ({
      profile: { ...DEFAULT_PROFILE },

      updateProfile: (updates) => {
        set((state) => ({
          profile: { ...state.profile, ...updates },
        }));
      },

      getInitials: () => {
        const name = get().profile.name;
        return (
          name
            .split(' ')
            .map((w) => w[0])
            .join('')
            .substring(0, 2)
            .toUpperCase() || 'SP'
        );
      },

      resetProfile: () => {
        // Reset in-memory Zustand state to blank defaults
        set({ profile: { ...DEFAULT_PROFILE } });
        // Also wipe the persisted localStorage key so the next user
        // who opens the app doesn't inherit this surveyor's data
        try {
          localStorage.removeItem('surveyos-profile');
        } catch { /* ignore in SSR/test environments */ }
      },
    }),
    {
      name: 'surveyos-profile',
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.profile = migrateProfile(state.profile);
        }
      },
    }
  )
);
