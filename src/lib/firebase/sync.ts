// ═══════════════════════════════════════════════════════════
// CLOUD SYNC SERVICE
// Reconciles IndexedDB with Firestore
// Photos are EXCLUDED from Firestore (too large, local only)
// Uses "Latest Update Wins" (updatedAt) approach
// ═══════════════════════════════════════════════════════════

import { doc, setDoc, getDoc, collection, query, where, getDocs, runTransaction, deleteField, type DocumentSnapshot } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from './config';
import { applySkewMargin } from './sync-cursor';
import { canOverwrite, ClaimConflictError, ClaimDeletedError, selectDirtyClaims } from './sync-guard';
import { ClaimData, SurveyorProfile } from '@/types';
import {
  getAllClaims,
  getClaimsWhere,
  saveClaim,
  setPushedAt,
  addRecoveredClaim,
  getAllPushedAt,
  getTombstones,
  getTombstoneIds,
  removeTombstone,
  deleteClaim,
  applyRemoteDeletion,
} from '../storage/indexeddb';
import {
  makeTombstone,
  isTombstone,
  type CloudClaimDoc,
  type ClaimTombstone,
} from '@/lib/sync/tombstone';
import { useProfileStore } from '@/stores/profile-store';
import { useClaimStore } from '@/stores/claim-store';
import { backupClaimToDrive } from '../drive';
import { logger } from '../utils/logger';

const LAST_SYNC_KEY_PREFIX = 'surveyos_last_sync_';

/**
 * Returns the ISO timestamp of the last successful cloud sync for this user.
 * null = never synced (full sync required).
 */
export function getLastSyncTimestamp(uid: string): string | null {
  return localStorage.getItem(`${LAST_SYNC_KEY_PREFIX}${uid}`);
}

/**
 * Records a successful sync completion time.
 * Call this after both push and pull succeed.
 */
export function setLastSyncTimestamp(uid: string, timestamp: string): void {
  localStorage.setItem(`${LAST_SYNC_KEY_PREFIX}${uid}`, timestamp);
}

/**
 * Makes a claim Firestore-safe: drops undefined object keys (Firestore rejects
 * undefined). Array slots become null, since an array can't skip an index.
 * Keys are dropped rather than nulled because a null reads back as a set value:
 * a cleared Dep% override came back as a 0% override. The push is a full
 * `tx.set`, so a dropped key does clear the field in the cloud.
 */
export function sanitize<T>(obj: T): T {
  if (obj === undefined) return null as unknown as T;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitize) as unknown as T;
  return Object.fromEntries(
    Object.entries(obj as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, sanitize(v)])
  ) as T;
}

/**
 * Strips photos from a claim before writing to Firestore.
 * Also sanitizes undefined → null (Firestore rejects undefined values).
 */
function stripPhotos(claim: ClaimData): Omit<ClaimData, 'photos'> & { photos: [] } {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { photos: _photos, ...rest } = claim;
  return sanitize({ ...rest, photos: [] }) as Omit<ClaimData, 'photos'> & { photos: [] };
}

/** A push result. `conflicted` means the write was REFUSED: the returned claim
 *  is the remote copy that was adopted, and the caller's data now lives only in
 *  the recovered store. Callers must not report success when this is set. */
export type PushResult = ClaimData & { conflicted?: true };

/**
 * Pushes a single local claim to Firestore (without photos).
 * Used by the 2s debounced auto-save in useCloudSync.
 * Version-guarded: on conflict (cloud is newer), adopts the remote copy.
 */
export async function pushClaimToCloud(uid: string, claim: ClaimData, opts?: { mirrorToDrive?: boolean }): Promise<PushResult> {
  const claimRef = doc(db, `users/${uid}/claims`, claim.id);
  const localVersion = claim.version ?? 0;

  // Version-guarded write: refuse if the cloud has moved ahead of us.
  let newVersion: number;
  try {
    newVersion = await runTransaction(db, async (tx) => {
      const snap = await tx.get(claimRef);
      const remote = snap.exists() ? (snap.data() as CloudClaimDoc) : null;

      // MUST precede the version check. The tombstone bumps `version`, so a
      // stale device would otherwise fail canOverwrite and land in
      // recoverFromConflict — which adopts the remote copy, replacing the
      // surveyor's real claim with a tombstone on his own device.
      if (remote && isTombstone(remote)) {
        throw new ClaimDeletedError(remote);
      }

      const cloudVersion = remote ? (remote.version ?? 0) : 0;
      if (!canOverwrite(localVersion, cloudVersion)) {
        throw new ClaimConflictError(remote as ClaimData);
      }
      const next = cloudVersion + 1;
      tx.set(claimRef, { ...stripPhotos(claim), version: next, ownerId: uid });
      return next;
    });
  } catch (err) {
    if (err instanceof ClaimDeletedError) {
      return recoverFromRemoteDeletion(claim, err.tombstone);
    }
    if (err instanceof ClaimConflictError) {
      return recoverFromConflict(claim, err.remote);
    }
    throw err;
  }

  // Reflect the new cloud generation locally without marking the claim dirty.
  const pushed: ClaimData = { ...claim, version: newVersion };
  await saveClaim(pushed, { preserveUpdatedAt: true });
  // ...and in the open claim the surveyor is editing. Without this the store
  // keeps its opened version forever, the next push is refused as a false
  // conflict, and the surveyor's work is stashed into Recovered.
  useClaimStore.getState().syncVersion(claim.id, newVersion);
  await setPushedAt(claim.id, claim.updatedAt);
  logger.log(`[Sync] Pushed claim ${claim.id} to cloud v${newVersion} (photos excluded).`);
  if (opts?.mirrorToDrive !== false) backupClaimToDrive(pushed).catch(() => {});
  return pushed;
}

/**
 * The cloud says this claim was deleted on another device. Deletion wins: the
 * local copy is removed. If it held work postdating the deletion, that copy is
 * kept in Recovered and the surveyor is told. A stale duplicate goes quietly —
 * a restored old laptop must not produce dozens of warnings on first sync.
 */
async function recoverFromRemoteDeletion(
  local: ClaimData,
  tombstone: ClaimTombstone,
): Promise<PushResult> {
  const outcome = await applyRemoteDeletion(local.id, tombstone.deletedAt);

  if (useClaimStore.getState().currentClaim?.id === local.id) {
    useClaimStore.getState().closeClaim();
  }

  if (outcome === 'stashed') {
    toast.warning(
      `"${local.reportNo || local.id}" was deleted on another device. Your unsaved changes were kept in Recovered.`,
    );
  }
  logger.log(`[Sync] Claim ${local.id} deleted remotely — local copy ${outcome}.`);
  return { ...local, conflicted: true };
}

/**
 * Option B recovery: the cloud already has a newer version than this device.
 * Stash the local (refused) copy, adopt the newer remote copy locally, and
 * tell the surveyor. Nothing is lost; the newest version becomes live.
 */
async function recoverFromConflict(local: ClaimData, remote: ClaimData): Promise<PushResult> {
  // Photos stay on the live claim (adopted below keeps them), so the stash leaves them out;
  // restoring it takes the live photos back. A full second copy of every photo filled the browser.
  await addRecoveredClaim({ ...local, photos: [] }, 'superseded-by-newer-device');
  const adopted: ClaimData = { ...remote, photos: (local.photos ?? []) };
  await saveClaim(adopted, { preserveUpdatedAt: true });
  useClaimStore.getState().syncVersion(adopted.id, adopted.version ?? 0);
  await setPushedAt(adopted.id, adopted.updatedAt);
  toast.warning(
    `"${local.reportNo || local.id}" could not be saved to the cloud — a newer version exists. Your changes were NOT saved; they are kept in Recovered.`,
    { duration: 12000 },
  );
  try {
    const channel = new BroadcastChannel('surveyos_claims_sync');
    channel.postMessage('CLAIMS_UPDATED');
    channel.close();
  } catch { /* BroadcastChannel unavailable in some environments */ }
  logger.log(`[Sync] Conflict on ${local.id} resolved — adopted remote v${remote.version ?? 0}, local stashed.`);
  return { ...adopted, conflicted: true };
}

/**
 * Overwrites a claim document with its tombstone.
 *
 * Runs in a transaction because `version` must be cloudVersion + 1 — writing a
 * stale version would let a stale device win `canOverwrite` and resurrect the
 * claim, defeating the whole design. If the document does not exist (the claim
 * was never uploaded) the tombstone is written at version 1.
 *
 * Idempotent: re-writing a tombstone over a tombstone simply restates the
 * deletion at a higher version.
 */
export async function writeTombstoneToCloud(uid: string, claimId: string): Promise<void> {
  const claimRef = doc(db, `users/${uid}/claims`, claimId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(claimRef);
    const cloudVersion = snap.exists() ? ((snap.data() as CloudClaimDoc).version ?? 0) : 0;
    tx.set(claimRef, makeTombstone(claimId, uid, cloudVersion + 1));
  });
}

/**
 * Flushes this device's pending deletions to the cloud.
 *
 * The local `tombstones` store is a queue of "deletes this device still owes
 * the cloud". Each one is written as a tombstone stub (not a hard delete) so
 * other devices can see it, then cleared from the queue.
 *
 * A failure keeps the entry queued for the next attempt. Expired/read-only
 * surveyors cannot write to Firestore at all (see firestore.rules
 * hasActiveAccess), so their deletions stay queued until access is restored —
 * their local tombstone still blocks resurrection on that device meanwhile.
 */
export async function syncTombstones(uid: string): Promise<void> {
  const tombstones = await getTombstones();
  if (tombstones.length === 0) return;

  logger.log(`[Sync] Flushing ${tombstones.length} pending deletion(s) to cloud.`);
  for (const t of tombstones) {
    try {
      await writeTombstoneToCloud(uid, t.id);
      // ponytail: the claim's Drive folder (photos + claim.json backup) is NOT
      // cleaned up here, so a deleted claim leaves an orphaned copy incl. PII.
      // Out of scope by decision; tracked as F5 in the data-storage audit.
      await removeTombstone(t.id);
      logger.log(`[Sync] Tombstone for ${t.id} written to cloud.`);
    } catch (err) {
      logger.error(`[Sync] Tombstone write for ${t.id} failed (stays queued):`, err);
    }
  }
}

/**
 * THE deletion entry point. Every delete in the app must route through here.
 *
 * Removes the claim locally at once (the UI never waits on the network), then
 * immediately attempts the cloud tombstone. Previously the cloud write was
 * deferred to the next login, so a deleted claim could sit in Firestore — and
 * in Cloud Vault — for the rest of the working day.
 *
 * @returns 'synced'  — the tombstone is in the cloud
 *          'pending' — offline or refused; queued and retried on the next sync
 */
export async function deleteClaimEverywhere(
  uid: string,
  claimId: string,
): Promise<'synced' | 'pending'> {
  await deleteClaim(claimId); // local removal + queue the pending tombstone
  try {
    await writeTombstoneToCloud(uid, claimId);
    await removeTombstone(claimId);
    return 'synced';
  } catch (err) {
    logger.error(`[Sync] Cloud tombstone for ${claimId} deferred:`, err);
    return 'pending';
  }
}

/**
 * Delta sync: pushes only claims changed since the last sync.
 * Falls back to full push if sinceTimestamp is null (first login on this device).
 * Batches writes in groups of 499 to stay within Firestore's batch limit.
 */
export async function syncDeltaToCloud(uid: string, sinceTimestamp: string | null) {
  // Only the changed claims are loaded (with their photos), not every claim.
  const changed = sinceTimestamp
    ? await getClaimsWhere(s => s.updatedAt > sinceTimestamp)
    : await getAllClaims();

  if (changed.length === 0) {
    logger.log('[Sync] Delta push: no local changes since last sync.');
    return;
  }

  logger.log(`[Sync] Delta push: ${changed.length} claim(s) changed since ${sinceTimestamp ?? 'never'}.`);

  let failures = 0;
  for (const claim of changed) {
    try {
      await pushClaimToCloud(uid, claim, { mirrorToDrive: false });
    } catch (err) {
      // ClaimConflictError is resolved inside pushClaimToCloud once Task 5
      // lands; any other error means this claim retries on the next sync.
      failures++;
      logger.error(`[Sync] Delta push failed for claim ${claim.id}:`, err);
    }
  }
  if (failures > 0) {
    logger.error(`[Sync] Delta push completed with ${failures} failure(s); they retry next sync.`);
  }
  logger.log(`[Sync] Delta push complete (${changed.length} claims processed).`);
}

/**
 * Pulls claims from Firestore that changed since sinceTimestamp.
 * Falls back to full pull if sinceTimestamp is null (first login on this device).
 * Reconciles with local: only overwrites if cloud version is newer.
 * Local photos are always preserved (cloud never stores them).
 */
export async function pullClaimsFromCloud(uid: string, sinceTimestamp: string | null) {
  const claimsRef = collection(db, `users/${uid}/claims`);
  // Roll the cursor back by a skew margin so a claim stamped on another
  // device's slightly-behind clock is never skipped. See sync-cursor.ts.
  const cursor = applySkewMargin(sinceTimestamp);
  const q = cursor
    ? query(claimsRef, where('updatedAt', '>', cursor))
    : query(claimsRef);
  const querySnap = await getDocs(q);

  // Partition at ingestion — the ONE place cloud documents enter the app.
  // Everything downstream then handles live claims only, by construction.
  // Filtering just the return value would be too late: the merge loop's
  // "brand-new claim from cloud" branch would write a stub into IndexedDB.
  const remoteClaims: ClaimData[] = [];
  const remoteTombstones: ClaimTombstone[] = [];
  querySnap.forEach((d) => {
    const data = d.data() as CloudClaimDoc;
    if (isTombstone(data)) remoteTombstones.push(data);
    else remoteClaims.push(data);
  });

  // Deletions first: a claim deleted elsewhere must go even if this pull also
  // carries an older live copy of it.
  for (const t of remoteTombstones) {
    const outcome = await applyRemoteDeletion(t.id, t.deletedAt);
    if (outcome !== 'absent') {
      logger.log(`[Sync] Remote deletion applied for ${t.id} (${outcome}).`);
    }
  }

  if (remoteClaims.length === 0 && remoteTombstones.length === 0) {
    logger.log('[Sync] Pull: no remote changes since last sync.');
    return remoteClaims;
  }

  logger.log(`[Sync] Pull: merging ${remoteClaims.length} claim(s) from cloud.`);

  // Hoist lookups once — avoids O(n²) from calling inside the loop
  // Only the local copies of the claims that came down are needed.
  const remoteIds = new Set(remoteClaims.map(c => c.id));
  const localList = await getClaimsWhere(s => remoteIds.has(s.id));
  const localMap = new Map(localList.map(c => [c.id, c]));
  const tombstoneIds = await getTombstoneIds();
  const pushedMap = await getAllPushedAt();

  for (const remote of remoteClaims) {
    // Skip any claim the user deleted locally — syncTombstones() is responsible
    // for deleting it from the cloud on the next push cycle.
    if (tombstoneIds.has(remote.id)) {
      logger.log(`[Sync] Skipping resurrection of tombstoned claim ${remote.id}.`);
      continue;
    }
    const local = localMap.get(remote.id);

    // Case 1: brand-new claim from cloud — always accept
    if (!local) {
      await saveClaim({ ...remote, photos: [] }, { preserveUpdatedAt: true });
      await setPushedAt(remote.id, remote.updatedAt);
      logger.log(`[Sync] Imported new claim ${remote.id} from cloud.`);
      continue;
    }

    // Case 2: local has unpushed edits — remote must NOT overwrite them.
    // A claim is "locally dirty" when its current updatedAt is newer than
    // the last value we successfully pushed to Firestore.
    const lastPushed = pushedMap.get(remote.id);
    const locallyDirty = !lastPushed || local.updatedAt > lastPushed;
    if (locallyDirty) {
      logger.log(`[Sync] Keeping local dirty claim ${remote.id} (unpushed edits).`);
      continue;
    }

    // Case 3: local is clean AND remote is newer — safe to overwrite.
    // Preserve local photos (never synced via Firestore).
    if (remote.updatedAt > local.updatedAt) {
      const mergedClaim: ClaimData = {
        ...remote,
        photos: local.photos ?? [],
      };
      await saveClaim(mergedClaim, { preserveUpdatedAt: true });
      // Re-record as pushed since local now matches remote.
      await setPushedAt(remote.id, remote.updatedAt);
      logger.log(`[Sync] Updated local claim ${remote.id} from cloud (photos preserved).`);
    }
  }

  const channel = new BroadcastChannel('surveyos_claims_sync');
  channel.postMessage('CLAIMS_UPDATED');
  channel.close();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('surveyos_claims_updated'));
  }

  return remoteClaims;
}

/**
 * Pushes the current profile to Firestore.
 * Strips locally-only fields before write:
 * - signatureDataUrl / stampDataUrl / geminiApiKeys / groqApiKeys / nvidiaApiKeys / ollamaApiKeys —
 *   synced instead via sync-secrets.ts to users/{uid}/secrets/*, so the Admin Panel's
 *   profile listing doesn't load every surveyor's keys and images.
 */
export async function pushProfileToCloud(uid: string, profile: SurveyorProfile) {
  const profileRef = doc(db, `users/${uid}/profile`, 'current');
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const {
    signatureDataUrl: _sig,
    stampDataUrl: _stamp,
    logoDataUrl: _logo,
    geminiApiKeys: _gKeys,
    groqApiKeys: _rKeys,
    nvidiaApiKeys: _nKeys,
    ollamaApiKeys: _oKeys,
    geminiApiKey: _gKey,
    groqApiKey: _rKey,
    isAdmin: _isAdmin, // Never overwrite from client — only set by admin actions in Firestore
    maxTeamSeats: _maxSeats, // Never overwrite from client — admin-granted quota only set by master admin
    allowedModules: _allowedModules, // Never overwrite from client — admin-granted ceiling
    ...cloudProfile
  } = profile;

  await setDoc(profileRef, {
    ...cloudProfile,
    ownerId: uid,
    // Purges the key that reached Firestore before it was stripped (pre-2026-09-16). Remove after one release.
    nvidiaApiKeys: deleteField(),
  }, { merge: true });
  logger.log(`[Sync] Profile pushed to cloud for user ${uid}.`);
}

/**
 * Pulls the profile from Firestore and merges into the local store.
 * Keys, signature and stamp are not in this doc — they are preserved here and
 * merged separately by pullSecretsFromCloud (sync-secrets.ts).
 */
/** `known`: a snapshot of the same doc the caller just read, to skip a second round trip. */
export async function pullProfileFromCloud(uid: string, known?: DocumentSnapshot) {
  const profileRef = doc(db, `users/${uid}/profile`, 'current');
  const profileSnap = known ?? await getDoc(profileRef);

  if (profileSnap.exists()) {
    const remoteProfile = profileSnap.data() as SurveyorProfile;
    const local = useProfileStore.getState().profile;

    useProfileStore.getState().updateProfile({
      ...remoteProfile,
      maxTeamSeats: remoteProfile.maxTeamSeats ?? local.maxTeamSeats ?? 0,
      allowedModules: remoteProfile.allowedModules, // admin-only; a removed ceiling must clear locally
      teamEmails: Array.isArray(remoteProfile.teamEmails) ? remoteProfile.teamEmails : (local.teamEmails ?? []),
      hideEarningsFromTeam: remoteProfile.hideEarningsFromTeam !== undefined ? remoteProfile.hideEarningsFromTeam : (local.hideEarningsFromTeam ?? true),
      // A mark made before the pull finished must survive it.
      ...(local.onboarding || remoteProfile.onboarding
        ? { onboarding: { ...local.onboarding, ...remoteProfile.onboarding } }
        : {}),
      signatureDataUrl: local.signatureDataUrl,
      stampDataUrl: local.stampDataUrl,
      logoDataUrl: local.logoDataUrl,
      geminiApiKeys: local.geminiApiKeys,
      groqApiKeys: local.groqApiKeys,
      nvidiaApiKeys: local.nvidiaApiKeys,
      ollamaApiKeys: local.ollamaApiKeys,
      geminiApiKey: local.geminiApiKey,
      groqApiKey: local.groqApiKey,
    });

    logger.log(`[Sync] Local profile updated from cloud for user ${uid}.`);
    return remoteProfile;
  }
  return null;
}

/**
 * Flushes all pending (dirty) claims to the cloud.
 * Returns counts of pushed, failed, and whether the flush was skipped (offline).
 * Called on logout/kick to ensure no claims are left unsync'd.
 */
export async function flushAllPendingToCloud(uid: string): Promise<{ pushed: number; failed: number; skipped: boolean }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { pushed: 0, failed: 0, skipped: true };
  }
  const pushedMap = await getAllPushedAt();
  const dirty = await getClaimsWhere(s => selectDirtyClaims([s], pushedMap).length > 0);
  let pushed = 0;
  let failed = 0;
  for (const claim of dirty) {
    try {
      await pushClaimToCloud(uid, claim);
      pushed++;
    } catch (err) {
      failed++;
      logger.error(`[Sync] flushAllPendingToCloud: ${claim.id} failed:`, err);
    }
  }
  return { pushed, failed, skipped: false };
}
