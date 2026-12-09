import { useEffect } from 'react';
import { useClaimStore } from '@/stores/claim-store';
import { useAuthStore } from '@/stores/auth-store';
import { getAllClaims, getClaim, TAB_ID, type ClaimSavedMessage } from '@/lib/storage/indexeddb';
import { calculateFeeSummary } from '@/lib/calculations/fees';
import { claimStage } from '@/lib/claims/stage';
import { claimSurveyDate } from '@/lib/claims/survey-date';
import type { ClaimData } from '@/types';
import type { ClaimSlice } from '@/stores/slices/claimSlice';

type ListItem = ClaimSlice['claimsList'][number];

function toListItem(c: ClaimData): ListItem {
  let stage: 'spot' | 'final' | 'reinspection' | 'bill-check' | 'valuation' = 'spot';
  // Simple logic to detect stage
  if (c.surveyType === 'valuation') stage = 'valuation';
  else if (c.billCheck?.billTotal > 0) stage = 'bill-check';
  else if (c.reinspection?.parts?.length > 0) stage = 'reinspection';
  else if (c.surveyType === 'final') stage = 'final';

  return {
    id: c.id,
    label: c.vehicle?.registrationNumber || 'Draft Claim',
    updatedAt: c.updatedAt,
    surveyDate: claimSurveyDate(c),
    surveyType: c.surveyType,
    reportNo: c.reportNo,
    vehicleNo: c.vehicle?.registrationNumber || '',
    insurerName: c.policy?.insurerName || '',
    insuredName: c.policy?.insuredName || '',
    stage,
    isCompleted: c.isCompleted || !!c.completedAt,
    feePaid: c.feeBill?.feePaid || false,
    feeTotal: c.feeBill ? calculateFeeSummary(c.feeBill).grandTotal : 0,
    isActive: c.isActive !== false,
    gDriveFolderId: c.gDriveFolderId ?? null,
    hasDocuments:
      Object.keys(c.documents ?? {}).length > 0 ||
      Object.keys(c.extractedData ?? {}).length > 0,
    claimNo: c.policy?.claimNumber || '',
    billDate: c.feeBill?.billDate || '',
    paymentStatus: c.feeBill?.paymentStatus || (c.feeBill?.feePaid ? 'paid' : 'unpaid'),
    amountReceived: c.feeBill?.amountReceived,
    tdsDeducted: c.feeBill?.tdsDeducted,
    utrNumber: c.feeBill?.utrNumber,
    paymentDate: c.feeBill?.paymentDate,
    next: claimStage(c, new Date()),
    courieredAt: c.courieredAt,
    portalUploadedAt: c.portalUploadedAt,
    heldNote: c.heldNote,
  };
}

const newestFirst = (a: { updatedAt: string }, b: { updatedAt: string }) =>
  new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();

/** The list with one claim's row replaced (or added), newest first. Pure. */
export function withClaim(list: readonly ListItem[], claim: ClaimData): ListItem[] {
  return [...list.filter((r) => r.id !== claim.id), toListItem(claim)].sort(newestFirst);
}

export function useClaimsLoader() {
  const { setClaimsList } = useClaimStore();
  const user = useAuthStore(s => s.user);
  const activeWorkspaceUid = useAuthStore(s => s.activeWorkspaceUid);

  useEffect(() => {
    // Wait until Firebase auth completes and initUserDB(uid) has been called.
    // useAuth.ts calls setUser() only AFTER initUserDB resolves, so a non-null
    // user here guarantees the IndexedDB connection is ready.
    if (!user) return;

    // Reads every claim, photos included: only on start, another tab, or a cloud pull.
    async function load() {
      try {
        const claims = await getAllClaims();
        setClaimsList(claims.map(toListItem).sort(newestFirst));
      } catch (err) {
        console.error('[useClaimsLoader] Failed to load claims:', err);
      }
    }

    load();

    const channel = new BroadcastChannel('surveyos_claims_sync');
    channel.onmessage = (e) => {
      const m = e.data as ClaimSavedMessage | string;
      if (m === 'CLAIMS_UPDATED') { load(); return; } // unknown change: read everything
      if (typeof m !== 'object' || m?.type !== 'CLAIM_SAVED' || m.tab === TAB_ID) return; // own saves: the event below has them
      // Another tab saved one claim: read just that one.
      getClaim(m.id)
        .then((c) => (c ? setClaimsList(withClaim(useClaimStore.getState().claimsList, c)) : load()))
        .catch(() => load());
    };

    // Same tab. saveClaim sends the saved claim, so only its row changes.
    // Before, every autosave re-read every claim with all its photos.
    const handleClaimsUpdated = (e: Event) => {
      const saved = (e as CustomEvent<ClaimData | undefined>).detail;
      if (saved?.id) setClaimsList(withClaim(useClaimStore.getState().claimsList, saved));
      else load();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('surveyos_claims_updated', handleClaimsUpdated);
    }

    return () => {
      channel.close();
      if (typeof window !== 'undefined') {
        window.removeEventListener('surveyos_claims_updated', handleClaimsUpdated);
      }
    };
  }, [setClaimsList, user, activeWorkspaceUid]);
}
