// ═══════════════════════════════════════════════════════════
// GOOGLE DRIVE INTEGRATION — Motor SurveyOS V2
// Token management, folder creation, file upload, index sync
// ═══════════════════════════════════════════════════════════

import { useUIStore } from '@/stores/ui-store';
import { useProfileStore } from '@/stores/profile-store';
import { isSandbox } from '@/lib/sandbox';
import type { ClaimData } from '@/types';
import { toast } from 'sonner';
import { partitionPhotos } from '@/lib/photos/document-annexure';
import { sanitizeRegNo } from '@/lib/reports/auto-file-report';
import { notifyDriveQueueChanged } from './queue-events';
import {
  addToDriveQueue,
  getDriveQueue,
  removeDriveQueueItem,
  incrementDriveQueueRetry,
  getDriveQueueCount,
  getClaim,
  saveClaim,
  getClaimsWhere,
  setDriveBackedAt,
  getAllDriveBackedAt,
} from '@/lib/storage/indexeddb';

// ─── Token State ─────────────────────────────────────────────────────────────
// Stored in localStorage so it survives page refreshes within the 58-min window.
const TOKEN_KEY  = 'surveyos_drive_token';
const EXPIRY_KEY = 'surveyos_drive_token_expiry';
const ROOT_FOLDER_NAME = 'SurveyOS';
const INDEX_FILE_NAME  = 'surveyos_index.json';
const MAX_RETRIES = 3;

function setStoredToken(token: string, expiresIn: number) {
  const expiry = Date.now() + expiresIn * 1000;
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(EXPIRY_KEY, String(expiry));
  } catch { /* storage full — ignore */ }
}

function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRY_KEY);
  } catch { /* ignore */ }
}

export function getDriveToken(): string | null {
  try {
    const token  = localStorage.getItem(TOKEN_KEY);
    const expiry = Number(localStorage.getItem(EXPIRY_KEY) || 0);
    if (token && Date.now() < expiry) return token;
    // Token expired — clean up storage
    if (token) clearStoredToken();
  } catch { /* localStorage unavailable */ }
  return null;
}

// ─── Silent token restore on page reload ─────────────────────────────────────
/**
 * Silently re-acquire a Drive access token without a popup.
 * Called on app load if `isDriveConnected` is true in localStorage.
 * Uses `prompt: 'none'` — if Google session is still active, returns a new token.
 * On failure (session expired, access revoked), clears the connected state.
 */
export function silentlyRestoreDriveToken(): Promise<boolean> {
  if (isSandbox()) return Promise.resolve(false);
  return new Promise((resolve) => {
    // @ts-ignore
    if (typeof google === 'undefined' || !google?.accounts?.oauth2) {
      resolve(false);
      return;
    }
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID;
    if (!clientId?.trim()) { resolve(false); return; }

    const { driveEmail } = useUIStore.getState();

    try {
      // @ts-ignore
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: [
          'https://www.googleapis.com/auth/drive.file',
          'https://www.googleapis.com/auth/userinfo.email',
        ].join(' '),
        error_callback: () => resolve(false), // non-OAuth failure: settle instead of hanging
        callback: async (response: any) => {
          if (response.error) {
            // Silent auth failed — do NOT disconnect. The token in localStorage
            // may still be valid (getDriveToken() checks expiry). If both are
            // gone, uploads will queue and the user will see a toast to re-link.
            resolve(false);
            return;
          }
          setStoredToken(response.access_token, response.expires_in ?? 3500);
          flushDriveQueue().catch(() => {});
          resolve(true);
        },
      });

      // `prompt: 'none'` + login_hint allows silent re-auth without a popup
      tokenClient.requestAccessToken({
        prompt: 'none',
        ...(driveEmail ? { login_hint: driveEmail } : {}),
      });
    } catch {
      // Silent auth unavailable — don't disconnect, token may still be in localStorage
      resolve(false);
    }
  });
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export function linkGoogleDrive(): Promise<boolean> {
  if (isSandbox()) {
    useUIStore.getState().setDriveConnected(true, 'sandbox-drive@surveyos.internal');
    return Promise.resolve(true);
  }
  return new Promise((resolve, reject) => {
    // @ts-ignore
    if (typeof google === 'undefined' || !google?.accounts?.oauth2) {
      return reject(new Error('Google Identity Services not loaded. Please wait a moment and try again.'));
    }

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID;
    if (!clientId?.trim()) {
      return reject(new Error('Google Drive is not configured. Contact support.'));
    }

    try {
      // @ts-ignore
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: [
          'https://www.googleapis.com/auth/drive.file',
          'https://www.googleapis.com/auth/userinfo.email',
        ].join(' '),
        // Popup closed or blocked fires only this; without it the promise never settles.
        error_callback: (err: { type?: string }) => {
          reject(new Error(
            err?.type === 'popup_closed' ? 'Google sign-in was closed.'
              : err?.type === 'popup_failed_to_open' ? 'Google sign-in popup was blocked. Allow popups and try again.'
                : 'Google sign-in did not complete.',
          ));
        },
        callback: async (response: any) => {
          if (response.error) {
            useUIStore.getState().setDriveConnected(false);
            return reject(new Error(response.error_description || response.error));
          }

          setStoredToken(response.access_token, response.expires_in ?? 3500);

          // Fetch the user's email
          try {
            const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${response.access_token}` },
            });
            const info = res.ok ? await res.json() : {};
            useUIStore.getState().setDriveConnected(true, info.email ?? 'Google Drive Linked');
          } catch {
            useUIStore.getState().setDriveConnected(true, 'Google Drive Linked');
          }

          // Flush any queued uploads now that we have a token
          flushDriveQueue();
          resolve(true);
        },
      });

      // Always show the account picker so the user consciously chooses
      // which Google account their Drive storage is linked to.
      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch (e: any) {
      reject(e);
    }
  });
}

// ─── Drive API helpers ────────────────────────────────────────────────────────

export async function driveRequest(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getDriveToken();
  if (!token) throw new Error('Drive not linked. Please link your Google Drive first.');

  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 401) {
      // Token expired or revoked — clear connected state so the Drive gate re-engages
      clearStoredToken();
      useUIStore.getState().setDriveConnected(false);
    }
    throw new Error(`Drive API error ${res.status}: ${text}`);
  }
  return res;
}

/** Find a folder by name under a given parent (undefined = root). Returns the oldest match's ID (as Scan does), or null. */
export async function findFolder(name: string, parentId?: string): Promise<string | null> {
  const q = parentId
    ? `name='${name}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`
    : `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;

  const res = await driveRequest(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive&orderBy=createdTime`
  );
  const data = await res.json();
  return data.files?.[0]?.id ?? null;
}

/** Create a folder and return its id. */
async function createFolder(name: string, parentId?: string): Promise<string> {
  const metadata: Record<string, any> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) metadata.parents = [parentId];

  const res = await driveRequest('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  const data = await res.json();
  return data.id as string;
}

/** Get or create the root SurveyOS folder. Cached in localStorage. */
export async function getRootFolder(): Promise<string> {
  const cached = localStorage.getItem('surveyos_drive_root');
  if (cached) return cached;

  let id = await findFolder(ROOT_FOLDER_NAME);
  if (!id) id = await createFolder(ROOT_FOLDER_NAME);
  localStorage.setItem('surveyos_drive_root', id);
  return id;
}

// ─── Index file (maps claimId → folderId) ────────────────────────────────────

async function getIndexFileId(rootId: string): Promise<string | null> {
  const q = `name='${INDEX_FILE_NAME}' and '${rootId}' in parents and trashed=false`;
  const res = await driveRequest(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)`
  );
  const data = await res.json();
  return data.files?.[0]?.id ?? null;
}

/** The SurveyOS root folder id, or null when there is none. Never creates anything. */
export async function findRootFolder(): Promise<string | null> {
  const cached = localStorage.getItem('surveyos_drive_root');
  if (cached) return cached;
  const id = await findFolder(ROOT_FOLDER_NAME);
  if (id) localStorage.setItem('surveyos_drive_root', id);
  return id;
}

/** Like loadDriveIndex but throws on any Drive/network failure ({} only when there is no index file). Pass [rootId] for a read-only lookup. */
export async function loadDriveIndexStrict(rootIdArg?: string): Promise<Record<string, string>> {
  const rootId = rootIdArg ?? await getRootFolder();
  const fileId = await getIndexFileId(rootId);
  if (!fileId) return {};
  const res = await driveRequest(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  return await res.json();
}

export async function loadDriveIndex(): Promise<Record<string, string>> {
  try {
    return await loadDriveIndexStrict();
  } catch {
    return {};
  }
}

export async function saveDriveIndex(index: Record<string, string>): Promise<void> {
  try {
    const rootId = await getRootFolder();
    const fileId = await getIndexFileId(rootId);
    // Safety guard: never overwrite an existing non-empty index with an empty map
    if (Object.keys(index).length === 0 && fileId) {
      try {
        const existing = await loadDriveIndexStrict(rootId);
        if (Object.keys(existing).length > 0) {
          console.warn('[Drive] Aborting saveDriveIndex with empty map to prevent wiping existing index');
          return;
        }
      } catch {
        console.warn('[Drive] Aborting saveDriveIndex with empty map to prevent wiping existing index');
        return;
      }
    }

    const content = JSON.stringify(index, null, 2);
    const blob = new Blob([content], { type: 'application/json' });

    if (fileId) {
      // Update existing
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify({})], { type: 'application/json' }));
      form.append('file', blob);
      await driveRequest(
        `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`,
        { method: 'PATCH', body: form }
      );
    } else {
      // Create new
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify({ name: INDEX_FILE_NAME, parents: [rootId] })], { type: 'application/json' }));
      form.append('file', blob);
      await driveRequest(
        `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`,
        { method: 'POST', body: form }
      );
    }
  } catch (e) {
    console.warn('[Drive] Failed to save index:', e);
  }
}

// ─── Claim Folder ─────────────────────────────────────────────────────────────

const claimFolderInFlight = new Map<string, Promise<string>>();

/**
 * Get or create a Drive folder for a claim: its one home folder (spec 2026-11-21-one-drive-folder-per-claim).
 * Order: the folder already saved for it, else the vehicle's one phone folder, else a new folder.
 * Returns the folder ID and stores it in the index and localStorage.
 * Calls for the same claim at the same moment share one lookup, so they never make two folders.
 * ponytail: per tab; two devices at the same instant can still make two (rare, both stay usable).
 */
export async function getOrCreateClaimFolder(claimId: string, label: string): Promise<string> {
  const cached = localStorage.getItem(`surveyos_drive_folder_${claimId}`);
  if (cached) return cached;
  let pending = claimFolderInFlight.get(claimId);
  if (!pending) {
    pending = findOrMakeClaimFolder(claimId, label).finally(() => claimFolderInFlight.delete(claimId));
    claimFolderInFlight.set(claimId, pending);
  }
  return pending;
}

async function findOrMakeClaimFolder(claimId: string, label: string): Promise<string> {
  const cacheKey = `surveyos_drive_folder_${claimId}`;

  let index: Record<string, string> = {};
  let indexLoaded = false;
  try {
    index = await loadDriveIndexStrict();
    indexLoaded = true;
  } catch (err) {
    console.warn('[Drive] Failed to load index strictly in getOrCreateClaimFolder:', err);
  }

  if (indexLoaded && index[claimId]) {
    localStorage.setItem(cacheKey, index[claimId]);
    return index[claimId];
  }

  // Check if claim already has a linked gDriveFolderId (e.g. chosen from Phone Scans or manually bound)
  let claim: ClaimData | undefined;
  try {
    claim = await getClaim(claimId);
    if (claim?.gDriveFolderId) {
      if (indexLoaded) {
        index[claimId] = claim.gDriveFolderId;
        await saveDriveIndex(index);
      }
      localStorage.setItem(cacheKey, claim.gDriveFolderId);
      return claim.gDriveFolderId;
    }
  } catch {
    // non-critical
  }

  // The vehicle's one phone folder, when there is exactly one: never a second folder for a scanned claim.
  // Only with the index loaded: without it Prime can't tell whether another claim already uses that folder.
  const { useClaimStore } = await import('@/stores/claim-store');
  const open = useClaimStore.getState().currentClaim;
  const vehicle = (open?.id === claimId ? open : claim)?.vehicle?.registrationNumber || label;
  // A Drive error here throws (the upload is queued and retried) rather than making a folder that may be a double.
  const phone = indexLoaded
    ? await (await import('@/lib/scan-import/drive-notes')).onePhoneFolderFor(vehicle, claimId, index)
    : null;

  const folderId = phone?.id ?? (await createFolder(`${label}_${claimId.slice(-6)}`, await getRootFolder()));
  const link: Partial<ClaimData> = { gDriveFolderId: folderId, ...(phone?.scanClaimId ? { scanClaimId: phone.scanClaimId } : {}) };

  // Update Drive index (only if safely loaded) + localStorage cache
  if (indexLoaded) {
    index[claimId] = folderId;
    await saveDriveIndex(index);
  }
  localStorage.setItem(cacheKey, folderId);

  // Persist folder ID back to the claim so the sync indicator works (the open claim through the store, or its autosave would drop it)
  try {
    if (useClaimStore.getState().currentClaim?.id === claimId) {
      useClaimStore.getState().updateClaim(link);
      return folderId;
    }
    const saved = await getClaim(claimId);
    if (saved) {
      await saveClaim({ ...saved, ...link });
      const channel = new BroadcastChannel('surveyos_claims_sync');
      channel.postMessage('CLAIMS_UPDATED');
      channel.close();
    }
  } catch {
    // Non-critical — indicator will show on next folder access
  }

  return folderId;
}

// ─── File Upload ──────────────────────────────────────────────────────────────

/**
 * Upload a file (Blob or File) to the claim's Drive folder.
 * If Drive is not linked or network fails, queues to IndexedDB for retry on reconnect.
 * Shows toast notifications — never silent.
 */
export async function uploadFileToDrive(
  claimId: string,
  fileName: string,
  blob: Blob,
  claimLabel: string = claimId,
  opts: { replace?: boolean } = {}
): Promise<void> {
  if (isSandbox()) return;
  const isLinked = useUIStore.getState().isDriveConnected;
  if (!getDriveToken()) {
    if (!isLinked) {
      // Drive is intentionally disconnected/unlinked: do not hoard files in local database
      return;
    }
    // Drive was connected but token is temporarily expired: queue for retry on token refresh
    const fileData = await blob.arrayBuffer();
    await addToDriveQueue({ claimId, claimLabel, fileName, fileData, mimeType: blob.type || 'application/octet-stream' });
    notifyDriveQueueChanged();
    const count = await getDriveQueueCount();
    toast.warning(`Drive token expired — "${fileName}" queued (${count} pending). Reconnect in Profile.`, { duration: 5000 });
    return;
  }

  try {
    const folderId = await getOrCreateClaimFolder(claimId, claimLabel);
    // Replace = overwrite the newest same-name file's content in place (PATCH, never delete).
    let existingId: string | undefined;
    if (opts.replace) {
      const esc = fileName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const q = `name='${esc}' and '${folderId}' in parents and trashed=false`;
      const found = await driveRequest(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&orderBy=${encodeURIComponent('modifiedTime desc')}&spaces=drive`
      );
      existingId = ((await found.json()).files ?? [])[0]?.id;
    }
    const metadata = existingId ? {} : { name: fileName, parents: [folderId] };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', blob);

    await driveRequest(
      existingId
        ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=multipart`
        : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      { method: existingId ? 'PATCH' : 'POST', body: form }
    );
    toast.success(`"${fileName}" uploaded to Drive.`, { duration: 2500 });
  } catch (e: any) {
    // Network failure — queue to IndexedDB for retry
    const fileData = await blob.arrayBuffer();
    await addToDriveQueue({ claimId, claimLabel, fileName, fileData, mimeType: blob.type || 'application/octet-stream' });
    notifyDriveQueueChanged();
    const count = await getDriveQueueCount();
    toast.error(`Upload failed for "${fileName}" — queued for retry when online (${count} pending).`, { duration: 6000 });
  }
}

/**
 * List all files (not folders) inside a Drive folder.
 */
export async function listFilesInFolder(
  folderId: string
): Promise<{ id: string; name: string; mimeType: string }[]> {
  const q = `'${folderId}' in parents and mimeType != 'application/vnd.google-apps.folder' and trashed=false`;
  const res = await driveRequest(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType)&spaces=drive`
  );
  const data = await res.json();
  return (data.files ?? []) as { id: string; name: string; mimeType: string }[];
}

/** Moves a file between folders: a parent change, so the file keeps its id and is never copied. */
export async function moveFile(fileId: string, toFolderId: string, fromFolderId: string): Promise<void> {
  const qs = new URLSearchParams({ addParents: toFolderId, removeParents: fromFolderId, fields: 'id' });
  await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${qs}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
}

/**
 * Download a Drive file by ID and return it as a base64 data URL.
 */
export async function downloadFileAsBase64(fileId: string, mimeType: string): Promise<string> {
  const res = await driveRequest(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
  );
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Delete a file from Google Drive by its file ID.
 * Used by duplicate upload detection to replace an existing file.
 */
export async function deleteFile(fileId: string): Promise<void> {
  await driveRequest(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
  });
}

/**
 * Drain the persistent Drive upload queue.
 * Called on reconnect or after Drive is linked.
 * Returns number of successfully uploaded files.
 */
export async function flushDriveQueue(): Promise<number> {
  if (!getDriveToken()) {
    toast.warning('Link your Google Drive in Profile to sync pending files.', { duration: 5000 });
    return 0;
  }

  const items = await getDriveQueue();
  if (items.length === 0) return 0;

  toast.info(`Syncing ${items.length} pending file(s) to Drive…`, { duration: 3000 });
  let successCount = 0;

  for (const item of items) {
    if (item.retries >= MAX_RETRIES) {
      // Record failure in localStorage so the UI can surface a recovery prompt
      try {
        const key = 'surveyos_failed_uploads';
        const existing = JSON.parse(localStorage.getItem(key) ?? '[]');
        existing.push({ claimId: item.claimId, claimLabel: item.claimLabel, fileName: item.fileName, failedAt: new Date().toISOString() });
        localStorage.setItem(key, JSON.stringify(existing));
      } catch { /* localStorage full — ignore */ }
      toast.error(`"${item.fileName}" failed after ${MAX_RETRIES} attempts. Check Settings > Failed Uploads to retry.`, { duration: 10000 });
      await removeDriveQueueItem(item.id);
      continue;
    }

    try {
      const blob = new Blob([item.fileData], { type: item.mimeType });
      const folderId = await getOrCreateClaimFolder(item.claimId, item.claimLabel);
      const metadata = { name: item.fileName, parents: [folderId] };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', blob);

      await driveRequest(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
        { method: 'POST', body: form }
      );

      await removeDriveQueueItem(item.id);
      successCount++;
    } catch {
      await incrementDriveQueueRetry(item.id);
    }
  }

  if (successCount > 0) {
    toast.success(`${successCount} file(s) synced to Drive.`, { duration: 3000 });
  }

  const remaining = await getDriveQueueCount();
  if (remaining > 0) {
    toast.warning(`${remaining} file(s) still pending — will retry when online.`, { duration: 5000 });
  }

  notifyDriveQueueChanged();
  return successCount;
}

// ─── Profile Backup / Restore ────────────────────────────────────────────────

const PROFILE_FILE_NAME = 'surveyos_profile_backup.json';

/**
 * Backs up the entire SurveyorProfile (including base64 signatures and API keys) 
 * to Google Drive as a JSON file in the root folder.
 */
export async function backupProfileToDrive(profile: any): Promise<void> {
  const token = getDriveToken();
  if (!token) return; // Silent return if not linked

  try {
    const rootId = await getRootFolder();
    
    // Check if the file already exists
    const q = `name='${PROFILE_FILE_NAME}' and '${rootId}' in parents and trashed=false`;
    const searchRes = await driveRequest(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)`
    );
    const searchData = await searchRes.json();
    const fileId = searchData.files?.[0]?.id ?? null;

    const content = JSON.stringify(profile, null, 2);
    const blob = new Blob([content], { type: 'application/json' });

    if (fileId) {
      // Update existing
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify({})], { type: 'application/json' }));
      form.append('file', blob);
      await driveRequest(
        `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`,
        { method: 'PATCH', body: form }
      );
    } else {
      // Create new
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify({ name: PROFILE_FILE_NAME, parents: [rootId] })], { type: 'application/json' }));
      form.append('file', blob);
      await driveRequest(
        `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`,
        { method: 'POST', body: form }
      );
    }
  } catch (e) {
    console.warn('[Drive] Failed to backup profile:', e);
  }
}

/**
 * Restores the SurveyorProfile from Google Drive.
 * This should typically be done once per session initialization.
 * Returns the profile object if found, otherwise null.
 */
export async function restoreProfileFromDrive(): Promise<any | null> {
  const token = getDriveToken();
  if (!token) return null; // Silent return if not linked

  try {
    const rootId = await getRootFolder();
    
    const q = `name='${PROFILE_FILE_NAME}' and '${rootId}' in parents and trashed=false`;
    const searchRes = await driveRequest(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)`
    );
    const searchData = await searchRes.json();
    const fileId = searchData.files?.[0]?.id ?? null;

    if (!fileId) return null;

    const res = await driveRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
    );
    return await res.json();
  } catch (e) {
    console.warn('[Drive] Failed to restore profile:', e);
    return null;
  }
}

// ─── Claim Backup / Restore ──────────────────────────────────────────────────
// A raw JSON replica of each claim, stored inside that claim's own Drive folder.
// Firestore remains the live source of truth; this is a passive, overwrite-on-sync
// backup so a deleted/corrupted vault doc can be recovered from the surveyor's Drive.

const CLAIM_BACKUP_FILE_NAME = 'claim.json';

/** Resolve an existing claim folder id without creating one (cache → Drive index). */
export async function findClaimFolderId(claimId: string): Promise<string | null> {
  const cached = localStorage.getItem(`surveyos_drive_folder_${claimId}`);
  if (cached) return cached;
  const index = await loadDriveIndex();
  return index[claimId] ?? null;
}

/**
 * Backs up a single claim as raw JSON to the surveyor's own Google Drive,
 * inside the claim's folder. Upserts `claim.json` (PATCH if present, else POST).
 * Best-effort: never throws. Records the backed-up updatedAt on success so the
 * Cloud Vault tab can show Drive sync status.
 * Returns 'skipped' (Drive not linked), 'ok' (backed up), or 'error'.
 */
let driveBackupChain: Promise<unknown> = Promise.resolve();

export async function backupClaimToDrive(claim: ClaimData): Promise<'ok' | 'skipped' | 'error'> {
  if (!getDriveToken()) return 'skipped';
  // Serialize every Drive backup through one chain. The search-then-upsert below
  // is the only place a duplicate claim.json (or folder) could appear — and only
  // if two backups for the same claim ran concurrently. One-at-a-time makes that
  // impossible, no matter how many buttons or auto-syncs fire it at once.
  const run = driveBackupChain.then(() => performClaimBackup(claim));
  driveBackupChain = run.catch(() => undefined);
  return run;
}

async function performClaimBackup(claim: ClaimData): Promise<'ok' | 'error'> {
  try {
    const regNo = sanitizeRegNo(claim.vehicle?.registrationNumber);
    const label = regNo || claim.reportNo?.trim() || claim.id;
    const folderId = await getOrCreateClaimFolder(claim.id, label);

    const q = `name='${CLAIM_BACKUP_FILE_NAME}' and '${folderId}' in parents and trashed=false`;
    const searchRes = await driveRequest(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)`
    );
    const searchData = await searchRes.json();
    const fileId = searchData.files?.[0]?.id ?? null;

    // Documents (RC/DL screenshots, policy schedules — kind:'document') never
    // leave the device: strip them before the claim is serialized for any
    // Drive backup. Damage photos are unaffected and still back up as before.
    const driveSafeClaim: ClaimData = {
      ...claim,
      photos: partitionPhotos(claim.photos).damage.map(d => d.item),
    };
    const content = JSON.stringify(driveSafeClaim, null, 2);
    const blob = new Blob([content], { type: 'application/json' });

    if (fileId) {
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify({})], { type: 'application/json' }));
      form.append('file', blob);
      await driveRequest(
        `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`,
        { method: 'PATCH', body: form }
      );
    } else {
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify({ name: CLAIM_BACKUP_FILE_NAME, parents: [folderId] })], { type: 'application/json' }));
      form.append('file', blob);
      await driveRequest(
        `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`,
        { method: 'POST', body: form }
      );
    }
    await setDriveBackedAt(claim.id, claim.updatedAt);
    return 'ok';
  } catch (e) {
    console.warn('[Drive] Failed to backup claim:', e);
    return 'error';
  }
}

/**
 * Backs up every local claim whose Drive replica is missing or stale.
 * Idempotent and duplicate-safe: each claim routes through the serialized
 * backupClaimToDrive, and claims already current on Drive are skipped up front.
 * No-op (returns zeros) when Drive isn't linked. Runs claims sequentially to
 * avoid Drive rate limits. Any failures stay pending and heal on the next call.
 */
export async function backupAllPendingToDrive(): Promise<{ total: number; backedUp: number; failed: number }> {
  if (!getDriveToken()) return { total: 0, backedUp: 0, failed: 0 };

  const driveMap = await getAllDriveBackedAt();
  // Only the claims that need a backup are loaded (with their photos), not every claim.
  const pending = await getClaimsWhere(c => {
    const backedAt = driveMap.get(c.id);
    return !backedAt || backedAt < c.updatedAt;
  });

  let backedUp = 0;
  let failed = 0;
  for (const claim of pending) {
    const result = await backupClaimToDrive(claim);
    if (result === 'ok') backedUp++;
    else if (result === 'error') failed++;
  }
  return { total: pending.length, backedUp, failed };
}

/**
 * Restores a single claim's raw JSON from Google Drive.
 * Reads `claim.json` from the claim's existing folder (does not create one).
 * Returns the ClaimData object, or null if not linked / not found / on error.
 */
export async function restoreClaimFromDrive(claimId: string): Promise<ClaimData | null> {
  if (!getDriveToken()) return null;

  try {
    const folderId = await findClaimFolderId(claimId);
    if (!folderId) return null;

    const q = `name='${CLAIM_BACKUP_FILE_NAME}' and '${folderId}' in parents and trashed=false`;
    const searchRes = await driveRequest(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)`
    );
    const searchData = await searchRes.json();
    const fileId = searchData.files?.[0]?.id ?? null;
    if (!fileId) return null;

    const res = await driveRequest(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
    );
    return (await res.json()) as ClaimData;
  } catch (e) {
    console.warn('[Drive] Failed to restore claim:', e);
    return null;
  }
}


