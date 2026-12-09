import { getClaim, getClaimIds, saveClaim, getCurrentUserId } from '@/lib/storage/indexeddb';
import { shrinkForClaim } from '@/lib/photos/download-drive-photos';
import { useClaimStore } from '@/stores/claim-store';

type Shrunk = { dataUrl: string; w: number; h: number };

export interface ShrinkResult {
  shrunk: number;
  savedBytes: number;
  skippedOpen: boolean;
}

/** Old databases: the shared "surveyos-v2", or another sign-in's "surveyos-v2-{uid}". Nothing else. */
export function isOldDbName(name: string, currentUid: string | null): boolean {
  if (!currentUid) return false; // signed out: can't tell which one is ours, so none
  return name === 'surveyos-v2' || (name.startsWith('surveyos-v2-') && name !== `surveyos-v2-${currentUid}`);
}

export async function findOldDatabases(): Promise<string[]> {
  if (typeof indexedDB === 'undefined' || !indexedDB.databases) return [];
  const uid = getCurrentUserId();
  const dbs = await indexedDB.databases();
  return dbs.map((d) => d.name ?? '').filter((n) => isOldDbName(n, uid));
}

export function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`Could not remove ${name}`));
    req.onblocked = () => reject(new Error('Close other SurveyOS tabs and try again.'));
  });
}

/**
 * Swap in the shrunk copy only where the photo still holds the very PNG we shrank
 * and the new one is smaller. Anything changed meanwhile is left alone.
 */
export function applyShrunk<P extends { dataUrl: string; w?: number; h?: number }>(
  photos: P[],
  done: Map<string, Shrunk>,
): { photos: P[]; shrunk: number; savedBytes: number } {
  let shrunk = 0;
  let savedBytes = 0;
  const out = photos.map((p) => {
    const s = done.get(p.dataUrl);
    if (!s || s.dataUrl.length >= p.dataUrl.length) return p;
    shrunk++;
    savedBytes += p.dataUrl.length - s.dataUrl.length;
    return { ...p, dataUrl: s.dataUrl, w: s.w, h: s.h };
  });
  return { photos: out, shrunk, savedBytes };
}

const isOpen = (id: string) => useClaimStore.getState().currentClaim?.id === id;

async function shrinkOneClaim(id: string): Promise<{ shrunk: number; savedBytes: number }> {
  const none = { shrunk: 0, savedBytes: 0 };
  const claim = await getClaim(id);
  const done = new Map<string, Shrunk>();
  for (const p of claim?.photos ?? []) {
    if (!p.dataUrl?.startsWith('data:image/png') || done.has(p.dataUrl)) continue;
    const s = await shrinkForClaim(p.dataUrl, p.name, p.kind ?? 'damage');
    if (s.dataUrl.length < p.dataUrl.length) done.set(p.dataUrl, s);
  }
  if (!done.size || isOpen(id)) return none;
  const fresh = await getClaim(id); // re-read: the claim may have changed while we shrank
  if (!fresh?.photos) return none;
  const r = applyShrunk(fresh.photos, done);
  if (!r.shrunk) return none;
  await saveClaim({ ...fresh, photos: r.photos }, { preserveUpdatedAt: true }); // photos are local-only
  return r;
}

/** Re-saves old PNG photos as JPEG, one claim at a time. The open claim is skipped. */
export async function shrinkOldPhotos(onProgress: (done: number, total: number) => void): Promise<ShrinkResult> {
  const ids = await getClaimIds();
  const result: ShrinkResult = { shrunk: 0, savedBytes: 0, skippedOpen: false };
  for (let i = 0; i < ids.length; i++) {
    onProgress(i + 1, ids.length);
    if (isOpen(ids[i])) {
      result.skippedOpen = true;
      continue;
    }
    const r = await shrinkOneClaim(ids[i]);
    result.shrunk += r.shrunk;
    result.savedBytes += r.savedBytes;
  }
  return result;
}
