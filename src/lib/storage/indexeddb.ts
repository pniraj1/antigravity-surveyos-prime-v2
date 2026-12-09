// ═══════════════════════════════════════════════════════════
// INDEXEDDB STORAGE — User-Scoped Offline-First Persistence
//
// ARCHITECTURE: Each surveyor gets their own IndexedDB database,
// named  `surveyos-v2-{firebaseUID}`.
//
// WHY USER-SCOPED:
//   If two surveyors share a PC and browser (e.g. a shared office
//   computer), their claims must never mix. Using a per-user database
//   guarantees hard isolation — Surveyor B opening the app after
//   Surveyor A logs out will see only their own data.
//
// USER IDs:
//   Firebase UIDs are globally unique, permanent identifiers tied to
//   a Google account. They do NOT change if the user changes their
//   email address. Format: 28-character alphanumeric string, e.g.
//   "QCgRlZdGF3etljVitH8xq3KsTqB2".
//   → Safe to use as a DB name suffix.
//   → Safe to use for subscription management / account suspension.
//
// LIFECYCLE:
//   1. initUserDB(uid)  — called by useAuth.ts when Firebase confirms login.
//                         Opens (or creates) the user's personal database.
//                         On first login after migration, copies claims
//                         from the legacy shared database.
//   2. closeUserDB()    — called by useAuth.ts when Firebase fires logout.
//                         Closes the DB connection and clears the module
//                         singleton so the next user starts clean.
//
// MIGRATION:
//   Legacy database name: "surveyos-v2" (shared, all users mixed together).
//   On first login per UID, claims from the legacy DB are copied into the
//   user's personal DB. A localStorage flag prevents re-migration.
//   The legacy DB is left intact as a safety net and can be manually
//   deleted after confirming all data migrated successfully.
//
// SUBSCRIPTION / ACCOUNT SUSPENSION:
//   The Firebase UID is the canonical identifier for a surveyor account.
//   To suspend an account: set { suspended: true } on the Firestore
//   profile document for that UID. The app reads this on login and can
//   block access accordingly. The UID is stable even if the surveyor
//   changes their Google account email.
// ═══════════════════════════════════════════════════════════

import { openDB, type IDBPDatabase } from 'idb';
import { toast } from 'sonner';
import type { ClaimData } from '@/types';
import { shouldStashOnRemoteDelete } from '@/lib/sync/tombstone';

// ─── Constants ───────────────────────────────────────────────────────────────

/**
 * Legacy database name (shared, pre-isolation).
 * Used only during one-time migration on first login per UID.
 */
const LEGACY_DB_NAME = 'surveyos-v2';

/**
 * Current database version. Bump this when adding new object stores
 * or indexes. The `upgrade` function handles all version transitions.
 */
const DB_VERSION = 8;

/**
 * localStorage key prefix for tracking whether a user's legacy data
 * has already been migrated to their personal database.
 * Full key: `surveyos_migrated_${uid}`
 */
const MIGRATION_FLAG_PREFIX = 'surveyos_migrated_';

// ─── Module-level State ──────────────────────────────────────────────────────
// These are intentionally module-scoped (not React state) because IndexedDB
// connections are shared across all components in a single browser tab.

/**
 * The Firebase UID of the currently active surveyor.
 * null = no user logged in, DB is closed.
 */
let currentUserId: string | null = null;

/**
 * Cached promise resolving to the open IDB connection for the current user.
 * Reset to null on logout or user switch so the next login opens a fresh DB.
 */
let dbPromise: Promise<IDBPDatabase<SurveyOSDB>> | null = null;

// ─── DB Schema ───────────────────────────────────────────────────────────────

export interface DriveQueueItem {
  id: string;
  claimId: string;
  claimLabel: string;
  fileName: string;
  fileData: ArrayBuffer;
  mimeType: string;
  createdAt: string;
  retries: number;
}

interface SurveyOSDB {
  claims: {
    key: string;
    value: ClaimData;
    indexes: {
      'by-updated': string;
      'by-survey-type': string;
    };
  };
  syncQueue: {
    key: string;
    value: {
      id: string;
      type: 'telemetry' | 'drive-upload' | 'claim-backup';
      payload: unknown;
      createdAt: string;
      retries: number;
    };
  };
  driveQueue: {
    key: string;
    value: DriveQueueItem;
  };
  learning: {
    key: string;
    value: unknown;
  };
  tombstones: {
    key: string;
    value: { id: string; deletedAt: string };
  };
  pushTracking: {
    key: string;
    value: { id: string; pushedUpdatedAt: string };
  };
  driveTracking: {
    key: string;
    value: { id: string; driveBackedUpAt: string };
  };
  driveFileCache: {
    key: string;
    value: {
      claimId: string;
      files: { id: string; name: string; mimeType: string }[];
      updatedAt: string;
    };
  };
  recoveredClaims: {
    key: string;
    value: {
      id: string;
      claimId: string;
      reportNo: string;
      claim: ClaimData;
      supersededAt: string;
      reason: string;
    };
  };
  benchmarkDoc: {
    key: string;
    value: {
      id: 'current';
      fileName: string;
      mimeType: string;
      blob: Blob;
      pageCount: number;
      expectedTotal: number;
      expectedItemCount: number | null;
      addedAt: number;
      addedBy: string;
    };
  };
  benchProfiles: { key: string; value: { id: string } };
  benchGold: { key: string; value: { profileId: string } };
  benchCells: { key: string; value: { id: string } };
  benchPdfs: { key: string; value: { id: string; blob: Blob; fileName: string } };
}

// ─── DB Lifecycle ─────────────────────────────────────────────────────────────

/**
 * Opens (or creates) the personal database for a surveyor.
 * Must be called BEFORE any read/write operation.
 *
 * Called by: useAuth.ts → onAuthStateChanged (when user logs in)
 *
 * @param uid - Firebase UID of the authenticated surveyor.
 *              Unique per Google account, permanent, safe as a DB key.
 */
export async function initUserDB(uid: string): Promise<void> {
  if (currentUserId === uid && dbPromise) {
    // Same user refreshed the page — DB already initialised, nothing to do.
    return;
  }

  // Different user (or first load) — close any existing connection first.
  if (dbPromise) {
    const oldDb = await dbPromise.catch(() => null);
    oldDb?.close();
  }

  currentUserId = uid;
  dbPromise = openDB<SurveyOSDB>(`surveyos-v2-${uid}`, DB_VERSION, {
    upgrade(db, oldVersion) {
      // Claims store — primary data store for survey claims
      if (!db.objectStoreNames.contains('claims')) {
        const claimStore = db.createObjectStore('claims', { keyPath: 'id' });
        claimStore.createIndex('by-updated', 'updatedAt');
        claimStore.createIndex('by-survey-type', 'surveyType');
      }
      // Sync queue — Firestore push retries when offline
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'id' });
      }
      // Learning data — AI learning feedback per surveyor
      if (!db.objectStoreNames.contains('learning')) {
        db.createObjectStore('learning', { keyPath: 'id' });
      }
      // Drive queue — pending Google Drive uploads (added in v2)
      if (oldVersion < 2 && !db.objectStoreNames.contains('driveQueue')) {
        db.createObjectStore('driveQueue', { keyPath: 'id' });
      }
      // Tombstones — deleted claim IDs, pushed to cloud to prevent resurrection (v3)
      if (oldVersion < 3 && !db.objectStoreNames.contains('tombstones')) {
        db.createObjectStore('tombstones', { keyPath: 'id' });
      }
      // Push tracking — last successfully-pushed updatedAt per claim (v3)
      if (oldVersion < 3 && !db.objectStoreNames.contains('pushTracking')) {
        db.createObjectStore('pushTracking', { keyPath: 'id' });
      }
      // Drive file cache — cached file listings per claim folder (v4)
      if (oldVersion < 4 && !db.objectStoreNames.contains('driveFileCache')) {
        db.createObjectStore('driveFileCache', { keyPath: 'claimId' });
      }
      // Drive tracking — last updatedAt backed up to Google Drive per claim (v5)
      if (oldVersion < 5 && !db.objectStoreNames.contains('driveTracking')) {
        db.createObjectStore('driveTracking', { keyPath: 'id' });
      }
      // Recovered claims — superseded local copies kept as a safety net (v6)
      if (oldVersion < 6 && !db.objectStoreNames.contains('recoveredClaims')) {
        db.createObjectStore('recoveredClaims', { keyPath: 'id' });
      }
      // Benchmark document — the admin's specimen estimate for probe accuracy
      // testing. Single slot, device-local (v7)
      if (oldVersion < 7 && !db.objectStoreNames.contains('benchmarkDoc')) {
        db.createObjectStore('benchmarkDoc', { keyPath: 'id' });
      }
      // Extraction bench (sandbox only): profiles, gold keys, test PDFs, cell results (v8)
      if (oldVersion < 8) {
        for (const [name, keyPath] of [
          ['benchProfiles', 'id'], ['benchGold', 'profileId'],
          ['benchCells', 'id'], ['benchPdfs', 'id'],
        ] as const) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath });
        }
      }
    },
    // An old tab still holding the previous version would stall the upgrade in a new tab.
    blocking() {
      dbPromise?.then(d => d.close()).catch(() => undefined);
    },
    blocked() {
      console.warn('[DB] Upgrade blocked by another open SurveyOS tab');
      toast.error('Close your other SurveyOS tabs so the app can finish updating.');
    },
  });

  // Run one-time migration from legacy shared DB (fire-and-forget, non-blocking)
  migrateFromLegacyDB(uid).catch(err =>
    console.warn('[DB] Legacy migration failed (non-critical):', err)
  );
}

/**
 * Closes the current user's database connection and clears the module state.
 * Must be called when a surveyor logs out so the next user starts clean.
 *
 * Called by: useAuth.ts → onAuthStateChanged (when user logs out)
 */
export async function closeUserDB(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise.catch(() => null);
    db?.close();
  }
  dbPromise = null;
  currentUserId = null;
}

/**
 * Returns the open database connection for the current user.
 * Throws if called before initUserDB — this is intentional to surface
 * coding errors where DB is accessed before auth is confirmed.
 */
function getDB(): Promise<IDBPDatabase<SurveyOSDB>> {
  if (!dbPromise || !currentUserId) {
    throw new Error(
      '[DB] No user database open. initUserDB(uid) must be called after login before any DB operation.'
    );
  }
  return dbPromise;
}

// ─── Extraction bench raw access (used by src/lib/bench/store.ts) ────────────

export type BenchStore = 'benchProfiles' | 'benchGold' | 'benchCells' | 'benchPdfs';

export async function benchPut(store: BenchStore, value: object): Promise<void> {
  const db = await getDB();
  await db.put(store, value as never);
}
export async function benchGet<T>(store: BenchStore, key: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get(store, key)) as T | undefined;
}
export async function benchGetAll<T>(store: BenchStore): Promise<T[]> {
  const db = await getDB();
  return (await db.getAll(store)) as T[];
}

// ─── One-time Migration from Legacy Shared DB ─────────────────────────────────

/**
 * Copies claims from the old shared "surveyos-v2" database into the
 * user's personal "surveyos-v2-{uid}" database.
 *
 * Runs once per UID, tracked by a localStorage flag.
 * The legacy database is NOT deleted (safety net).
 *
 * @param uid - Firebase UID of the authenticated surveyor.
 */
async function migrateFromLegacyDB(uid: string): Promise<void> {
  const migrationKey = `${MIGRATION_FLAG_PREFIX}${uid}`;

  // Skip if already migrated
  if (localStorage.getItem(migrationKey) === 'done') return;

  // Step 1: Try to open the legacy DB. If it doesn't exist, migration is
  // trivially complete — mark done and return.
  let legacyDb: IDBPDatabase | null = null;
  let legacyClaims: ClaimData[] = [];
  try {
    legacyDb = await openDB(LEGACY_DB_NAME, DB_VERSION);
    legacyClaims = (await legacyDb.getAll('claims')) as ClaimData[];
  } catch {
    // Legacy DB doesn't exist on this device — normal for fresh installs
    localStorage.setItem(migrationKey, 'done');
    legacyDb?.close();
    return;
  }

  // Step 2: Perform migration. If anything throws here, DO NOT mark done —
  // we want the next login to retry so data isn't lost permanently.
  try {
    // Strict ownerId match: un-owned legacy claims stay in legacy DB for
    // manual recovery. This prevents cross-account leakage on shared devices.
    const owned = legacyClaims.filter((c: ClaimData) => c.ownerId === uid);
    if (owned.length === 0) {
      localStorage.setItem(migrationKey, 'done');
      return;
    }
    const db = await getDB();
    const tx = db.transaction('claims', 'readwrite');
    await Promise.all(owned.map((c: ClaimData) => tx.store.put(c)));
    await tx.done;

    // Only mark done after the transaction has committed successfully.
    localStorage.setItem(migrationKey, 'done');
    console.info(
      `[DB] Migrated ${owned.length} of ${legacyClaims.length} legacy claim(s) to surveyos-v2-${uid}`
    );
  } catch (err) {
    // Transaction failed — leave flag unset so migration retries next login
    console.warn('[DB] Legacy migration transaction failed, will retry on next login:', err);
  } finally {
    legacyDb?.close();
  }
}

// ─── Claims CRUD ──────────────────────────────────────────────────────────────

/**
 * Save or update a claim in the current user's database.
 * Automatically updates `updatedAt` and notifies other tabs via BroadcastChannel.
 */
export class StorageFullError extends Error {
  constructor() {
    super('STORAGE_QUOTA_EXCEEDED');
    this.name = 'StorageFullError';
  }
}

/** Identifies this browser tab in claim-saved messages. */
export const TAB_ID = Math.random().toString(36).slice(2);
export interface ClaimSavedMessage { type: 'CLAIM_SAVED'; id: string; tab: string }

export async function saveClaim(
  claim: ClaimData,
  options: { preserveUpdatedAt?: boolean } = {}
): Promise<void> {
  const db = await getDB();
  const toWrite = options.preserveUpdatedAt
    ? claim
    : { ...claim, updatedAt: new Date().toISOString() };
  try {
    await db.put('claims', toWrite);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new StorageFullError();
    }
    throw err;
  }

  try {
    // Says which claim and which tab, so listeners re-read one claim, not all of them
    // (a BroadcastChannel message also reaches other listeners in this same tab).
    const msg: ClaimSavedMessage = { type: 'CLAIM_SAVED', id: toWrite.id, tab: TAB_ID };
    const channel = new BroadcastChannel('surveyos_claims_sync');
    channel.postMessage(msg);
    channel.close();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('surveyos_claims_updated', { detail: toWrite }));
    }
  } catch {
    // BroadcastChannel unavailable in some environments — ignore
  }
}

/** Retrieve a single claim by its ID. Returns undefined if not found. */
export async function getClaim(id: string): Promise<ClaimData | undefined> {
  const db = await getDB();
  return db.get('claims', id);
}

/** Retrieve all claims for the current user, sorted by last updated (oldest first). */
export async function getAllClaims(): Promise<ClaimData[]> {
  const db = await getDB();
  return db.getAllFromIndex('claims', 'by-updated');
}

export interface ClaimStamp { id: string; updatedAt: string }

/**
 * Each claim's id and updatedAt, read from the 'by-updated' index keys only:
 * no claim record (and none of its photos) is loaded. Use this to decide which
 * claims need work, then getClaim() only those.
 */
export async function getClaimStamps(): Promise<ClaimStamp[]> {
  const db = await getDB();
  const out: ClaimStamp[] = [];
  let cursor = await db.transaction('claims').store.index('by-updated').openKeyCursor();
  while (cursor) {
    out.push({ id: String(cursor.primaryKey), updatedAt: String(cursor.key) });
    cursor = await cursor.continue();
  }
  return out;
}

/** Full records of only the claims whose stamp passes `keep`, oldest first. */
export async function getClaimsWhere(keep: (s: ClaimStamp) => boolean): Promise<ClaimData[]> {
  const ids = (await getClaimStamps()).filter(keep).map((s) => s.id);
  const db = await getDB();
  const found = await Promise.all(ids.map((id) => db.get('claims', id)));
  return found.filter((c): c is ClaimData => !!c);
}

/**
 * Permanently delete a claim from the current user's database and
 * record a tombstone so the cloud deletion can be synced later and so
 * the next pull doesn't resurrect the claim.
 */
/**
 * A deleted claim's PC-folder record goes with it, so `claim-handles` never fills with dead claims.
 * Dynamic import: claim-folder-store reads the claim store, which imports this file. Best effort, never throws.
 * ponytail: no startup sweep: the claims DB is per signed-in user, the folder DB is per browser.
 */
function forgetClaimFolder(id: string): void {
  void import('./claim-folder-store').then((m) => m.removeClaimFolderHandle(id)).catch(() => {});
}

export async function deleteClaim(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['claims', 'tombstones', 'pushTracking'], 'readwrite');
  await tx.objectStore('claims').delete(id);
  await tx.objectStore('tombstones').put({ id, deletedAt: new Date().toISOString() });
  // Clean up push tracking for the deleted claim
  await tx.objectStore('pushTracking').delete(id);
  await tx.done;
  forgetClaimFolder(id);
}

// ─── Tombstones ──────────────────────────────────────────────────────────────
// Records deleted claim IDs so the cloud can be told to delete them and
// the pull reconciler can skip any remote docs that were deleted locally.

export async function getTombstones(): Promise<{ id: string; deletedAt: string }[]> {
  const db = await getDB();
  return db.getAll('tombstones');
}

export async function getTombstoneIds(): Promise<Set<string>> {
  const db = await getDB();
  const all = await db.getAll('tombstones');
  return new Set(all.map(t => t.id));
}

export async function removeTombstone(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('tombstones', id);
}

/** The store operations applyRemoteDeletion performs. Injectable for tests —
 *  vi.mock cannot intercept a module's calls to itself, and there is no
 *  fake-indexeddb in this project. */
export interface RemoteDeletionDeps {
  getClaim: (id: string) => Promise<ClaimData | undefined>;
  addRecoveredClaim: (claim: ClaimData, reason: string) => Promise<void>;
  removeClaimRecord: (id: string) => Promise<void>;
}

/** Production wiring: remove the claim and its push-tracking row together. */
const defaultRemoteDeletionDeps: RemoteDeletionDeps = {
  getClaim: (id) => getClaim(id),
  addRecoveredClaim: (claim, reason) => addRecoveredClaim(claim, reason),
  removeClaimRecord: async (id) => {
    const db = await getDB();
    const tx = db.transaction(['claims', 'pushTracking'], 'readwrite');
    await tx.objectStore('claims').delete(id);
    await tx.objectStore('pushTracking').delete(id);
    await tx.done;
    forgetClaimFolder(id);
  },
};

/**
 * Applies a deletion that happened on ANOTHER device.
 *
 * Deletion always wins — the claim leaves this device. But if this device
 * holds work that postdates the deletion, that copy goes to Recovered first,
 * so field work is never destroyed silently.
 *
 * Deliberately does NOT write a local tombstone: the `tombstones` store means
 * "this device owes the cloud a delete", and a deletion learned FROM the cloud
 * owes it nothing.
 *
 * @returns 'stashed'  — removed, a copy was kept in Recovered
 *          'dropped'  — removed, it was a stale duplicate
 *          'absent'   — this device never had it
 */
export async function applyRemoteDeletion(
  claimId: string,
  deletedAt: string,
  deps: RemoteDeletionDeps = defaultRemoteDeletionDeps,
): Promise<'stashed' | 'dropped' | 'absent'> {
  const existing = await deps.getClaim(claimId);
  if (!existing) return 'absent';

  const stash = shouldStashOnRemoteDelete(existing.updatedAt, deletedAt);
  if (stash) {
    await deps.addRecoveredClaim(existing, 'deleted-on-another-device');
  }

  await deps.removeClaimRecord(claimId);
  return stash ? 'stashed' : 'dropped';
}

// ─── Push Tracking ───────────────────────────────────────────────────────────
// Records the `updatedAt` value that was last successfully pushed to Firestore.
// Used by the pull reconciler to detect locally-dirty claims that must not be
// overwritten by remote even if remote.updatedAt > local.updatedAt.

export async function setPushedAt(id: string, pushedUpdatedAt: string): Promise<void> {
  const db = await getDB();
  await db.put('pushTracking', { id, pushedUpdatedAt });
}

export async function getPushedAt(id: string): Promise<string | null> {
  const db = await getDB();
  const rec = await db.get('pushTracking', id);
  return rec?.pushedUpdatedAt ?? null;
}

export async function getAllPushedAt(): Promise<Map<string, string>> {
  const db = await getDB();
  const all = await db.getAll('pushTracking');
  return new Map(all.map(r => [r.id, r.pushedUpdatedAt]));
}

// ─── Drive Backup Tracking ───────────────────────────────────────────────────
// Records the `updatedAt` value last successfully backed up to Google Drive per
// claim (this device's knowledge). Used by the Cloud Vault tab to show which
// claims have a current Drive replica. Device-local, like pushTracking — a claim
// backed up on another device shows here only after this device backs it up too.

export async function setDriveBackedAt(id: string, driveBackedUpAt: string): Promise<void> {
  const db = await getDB();
  await db.put('driveTracking', { id, driveBackedUpAt });
}

export async function getAllDriveBackedAt(): Promise<Map<string, string>> {
  const db = await getDB();
  const all = await db.getAll('driveTracking');
  return new Map(all.map(r => [r.id, r.driveBackedUpAt]));
}

// ─── Benchmark Document ──────────────────────────────────────────────────────
// The admin's specimen estimate, used by the AI Models panel to score how
// accurately each model extracts a real multi-page document. Single slot,
// device-local — it never goes to Firestore or Firebase Storage.

export interface BenchmarkDocRecord {
  id: 'current';
  fileName: string;
  mimeType: string;
  blob: Blob;
  pageCount: number;
  expectedTotal: number;
  expectedItemCount: number | null;
  addedAt: number;
  addedBy: string;
}

export async function putBenchmarkDoc(doc: BenchmarkDocRecord): Promise<void> {
  const db = await getDB();
  await db.put('benchmarkDoc', doc);
}

export async function readBenchmarkDoc(): Promise<BenchmarkDocRecord | null> {
  const db = await getDB();
  return (await db.get('benchmarkDoc', 'current')) ?? null;
}

export async function removeBenchmarkDoc(): Promise<void> {
  const db = await getDB();
  await db.delete('benchmarkDoc', 'current');
}

// ─── Sync Queue ───────────────────────────────────────────────────────────────
// Stores Firestore push operations that failed while offline.
// Drained automatically by useCloudSync when connectivity returns.

export async function addToSyncQueue(
  type: 'telemetry' | 'drive-upload' | 'claim-backup',
  payload: unknown
): Promise<void> {
  const db = await getDB();
  await db.put('syncQueue', {
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
    retries: 0,
  });
}

export async function getSyncQueue(): Promise<SurveyOSDB['syncQueue']['value'][]> {
  const db = await getDB();
  return db.getAll('syncQueue');
}

export async function removeSyncItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
}

// ─── Drive Upload Queue ───────────────────────────────────────────────────────
// Persists failed or pending Google Drive uploads across page refreshes.
// Files are stored as ArrayBuffer so IndexedDB can serialise them.
// Drained automatically by flushDriveQueue() in src/lib/drive/index.ts.

const DRIVE_QUEUE_SIZE_LIMIT = 500 * 1024 * 1024; // 500 MB

export async function addToDriveQueue(
  item: Omit<DriveQueueItem, 'id' | 'createdAt' | 'retries'>
): Promise<void> {
  const db = await getDB();

  const existing = await db.getAll('driveQueue');
  const totalBytes = existing.reduce((sum, q) => sum + q.fileData.byteLength, 0);
  if (totalBytes + item.fileData.byteLength > DRIVE_QUEUE_SIZE_LIMIT) {
    console.warn('[DriveQueue] Queue exceeds 500 MB — Drive may not be syncing. Item rejected:', item.fileName);
    throw new Error('DRIVE_QUEUE_FULL');
  }

  await db.put('driveQueue', {
    ...item,
    id: `drive-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    retries: 0,
  });
}

export async function getDriveQueue(): Promise<DriveQueueItem[]> {
  const db = await getDB();
  return db.getAll('driveQueue');
}

export async function removeDriveQueueItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('driveQueue', id);
}

export async function incrementDriveQueueRetry(id: string): Promise<void> {
  const db = await getDB();
  const item = await db.get('driveQueue', id);
  if (item) {
    await db.put('driveQueue', { ...item, retries: item.retries + 1 });
  }
}

export async function getDriveQueueCount(): Promise<number> {
  const db = await getDB();
  return db.count('driveQueue');
}

// ─── Learning Data ────────────────────────────────────────────────────────────
// Stores per-surveyor AI learning feedback (vehicle damage patterns, etc.)

export async function saveLearningData(key: string, data: unknown): Promise<void> {
  const db = await getDB();
  await db.put('learning', { id: key, ...(data as Record<string, unknown>) });
}

export async function getLearningData(key: string): Promise<unknown> {
  const db = await getDB();
  return db.get('learning', key);
}

// ─── Drive File Cache ────────────────────────────────────────────────────────

export interface DriveFileCacheEntry {
  id: string;
  name: string;
  mimeType: string;
}

export async function getDriveFileCache(claimId: string): Promise<DriveFileCacheEntry[] | null> {
  const db = await getDB();
  const record = await db.get('driveFileCache', claimId);
  return record?.files ?? null;
}

export async function setDriveFileCache(claimId: string, files: DriveFileCacheEntry[]): Promise<void> {
  const db = await getDB();
  await db.put('driveFileCache', {
    claimId,
    files,
    updatedAt: new Date().toISOString(),
  });
}

// ─── Recovered Claims ────────────────────────────────────────────────────────
// Stores superseded local copies as a safety net (Option B for sync conflicts).

export interface RecoveredClaim {
  id: string;
  claimId: string;
  reportNo: string;
  claim: ClaimData;
  supersededAt: string;
  reason: string;
}

export async function addRecoveredClaim(claim: ClaimData, reason: string): Promise<void> {
  const db = await getDB();
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `rec-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await db.put('recoveredClaims', {
    id,
    claimId: claim.id,
    reportNo: claim.reportNo ?? '',
    claim,
    supersededAt: new Date().toISOString(),
    reason,
  });
  await pruneRecoveredCopies(claim.id);
}

/** Recovered copies kept per claim; older ones are deleted. */
export const RECOVERED_PER_CLAIM = 3;

/** Deletes all but the newest RECOVERED_PER_CLAIM copies of one claim. */
async function pruneRecoveredCopies(claimId: string): Promise<void> {
  const db = await getDB();
  const mine = (await db.getAll('recoveredClaims'))
    .filter((r) => r.claimId === claimId)
    .sort((a, b) => (a.supersededAt < b.supersededAt ? 1 : -1));
  for (const old of mine.slice(RECOVERED_PER_CLAIM)) await db.delete('recoveredClaims', old.id);
}

export async function getRecoveredClaims(): Promise<RecoveredClaim[]> {
  const db = await getDB();
  const all = await db.getAll('recoveredClaims');
  return all.sort((a, b) => (a.supersededAt < b.supersededAt ? 1 : -1));
}

// ─── Storage Maintenance & Pruning ──────────────────────────────────────────

export interface StorageSummary {
  claimsCount: number;
  driveQueueCount: number;
  driveQueueBytes: number;
  recoveredClaimsCount: number;
}

export async function getStorageUsageSummary(): Promise<StorageSummary> {
  const db = await getDB();
  const claimsCount = await db.count('claims');
  const driveItems = await db.getAll('driveQueue');
  const driveQueueBytes = driveItems.reduce((acc, item) => acc + (item.fileData?.byteLength || 0), 0);
  const recoveredClaimsCount = await db.count('recoveredClaims');

  return {
    claimsCount,
    driveQueueCount: driveItems.length,
    driveQueueBytes,
    recoveredClaimsCount,
  };
}

export async function clearDriveQueue(): Promise<void> {
  const db = await getDB();
  await db.clear('driveQueue');
}

export async function clearRecoveredClaims(): Promise<void> {
  const db = await getDB();
  await db.clear('recoveredClaims');
}

// ─── Storage sizes (Storage Cleanup card) ───────────────────────────────────

/** Firebase UID whose database is open, or null when signed out. */
export function getCurrentUserId(): string | null {
  return currentUserId;
}

export interface StorageSizes {
  claimsBytes: number;
  pngPhotoBytes: number;
  recoveredBytes: number;
}

// ponytail: JSON length ≈ bytes (base64 is ASCII). One record at a time via cursor, so all claims are never in memory together.
export async function getStorageSizes(): Promise<StorageSizes> {
  const db = await getDB();
  let claimsBytes = 0;
  let pngPhotoBytes = 0;
  let recoveredBytes = 0;
  let cursor = await db.transaction('claims').store.openCursor();
  while (cursor) {
    claimsBytes += JSON.stringify(cursor.value).length;
    for (const p of cursor.value.photos ?? []) {
      if (p.dataUrl?.startsWith('data:image/png')) pngPhotoBytes += p.dataUrl.length;
    }
    cursor = await cursor.continue();
  }
  let rec = await db.transaction('recoveredClaims').store.openCursor();
  while (rec) {
    recoveredBytes += JSON.stringify(rec.value).length;
    rec = await rec.continue();
  }
  return { claimsBytes, pngPhotoBytes, recoveredBytes };
}

/** IDs of every saved claim (keys only, no records loaded). */
export async function getClaimIds(): Promise<string[]> {
  const db = await getDB();
  return (await db.getAllKeys('claims')) as string[];
}
