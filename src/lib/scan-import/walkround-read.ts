/** Phone walk-round recordings: find them (manifest, zip or Drive), read each once with Gemini, cache on the claim. */
import type { ClaimData } from '@/types';
import { callAIGateway, AllProvidersBusyError } from '@/lib/ai/service';
import { buildWalkroundPrompt, parseWalkround, type Walkround } from './walkround';
import { download, listTree, type ListedFile } from './drive-source';
import { sha256 } from './import';
import { MANIFEST_NAME } from './manifest';

export interface PhoneRecording {
  path: string; name: string; number: number; sha256: string; seconds: number; recordedAt: string;
  blob?: Blob; driveId?: string;
}

/** Gemini's inline request limit is ~20 MB after base64 (×4/3): 14 MB of audio is the most that fits. */
export const MAX_RECORDING_BYTES = 14_000_000;
const PATH = /^Recordings\/(Walk-round (\d+)\.m4a)$/;

/** Valid manifest `recordings` items only (path must be `Recordings/Walk-round <n>.m4a`), sorted by number. */
export function recordingsFromManifest(manifest: unknown): PhoneRecording[] {
  const list = (manifest as { recordings?: unknown } | null)?.recordings;
  if (!Array.isArray(list)) return [];
  const out: PhoneRecording[] = [];
  for (const r of list) {
    const m = typeof r?.path === 'string' ? PATH.exec(r.path) : null;
    if (!m || typeof r.sha256 !== 'string' || !r.sha256) continue;
    out.push({ path: r.path, name: m[1], number: Number(m[2]), sha256: r.sha256, seconds: Number(r.seconds) || 0, recordedAt: String(r.recordedAt ?? '') });
  }
  return out.sort((a, b) => a.number - b.number);
}

/** Recordings still to review: not applied yet (read-but-not-applied ones stay; the dialog shows them from cache). */
export const unreadRecordings = (claim: ClaimData, recs: PhoneRecording[]): PhoneRecording[] =>
  recs.filter((r) => !claim.scanImport?.recordings?.[r.sha256]?.appliedAt);

export async function attachZipBlobs(recs: PhoneRecording[], files: Map<string, Blob>, root: string): Promise<PhoneRecording[]> {
  return recs.map((r) => ({ ...r, blob: files.get(root + r.path) ?? r.blob }));
}

const withDriveIds = (recs: PhoneRecording[], listed: ListedFile[]): PhoneRecording[] => {
  const ids = new Map(listed.map((f) => [f.name, f.id]));
  return recs.map((r) => ({ ...r, driveId: ids.get(r.path) ?? r.driveId }));
};

export async function attachDriveIds(recs: PhoneRecording[], folderId: string): Promise<PhoneRecording[]> {
  return recs.length ? withDriveIds(recs, await listTree(folderId)) : recs;
}

/** The recordings in a phone folder on Drive, read from its manifest alone: no local folder or full import needed. */
export async function recordingsFromDriveFolder(folderId: string): Promise<PhoneRecording[]> {
  const listed = await listTree(folderId);
  const m = listed.find((l) => l.name === MANIFEST_NAME);
  if (!m) return [];
  const recs = recordingsFromManifest(JSON.parse(await (await download(m.id)).text()));
  return recs.length ? withDriveIds(recs, listed) : recs;
}

export function assertReadable(bytes: number): void {
  if (bytes > MAX_RECORDING_BYTES) throw new Error('This recording is too long to read in one go (over ~60 min).');
}

const toDataUrl = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const fr = new FileReader();
  fr.onload = () => resolve(String(fr.result));
  fr.onerror = () => reject(fr.error ?? new Error('Could not read the recording.'));
  fr.readAsDataURL(new Blob([blob], { type: 'audio/mp4' }));
});

const NEEDS_KEY = 'Reading a walk-round needs a Gemini key (Flash or Flash-Lite) with calls left today, in Profile → AI.';

/** Refuses a recording whose bytes are not the ones the phone recorded (cut off on the way), before any paid call. */
export async function assertWhole(blob: Blob, sha: string): Promise<void> {
  if ((await sha256(blob)) !== sha) throw new Error('This recording is incomplete. Send it again from the phone.');
}

/** Sends one recording to Gemini and parses the answer. I/O: not unit-tested. */
export async function listenTo(rec: PhoneRecording): Promise<Walkround> {
  const blob = rec.blob ?? (rec.driveId ? await download(rec.driveId) : null);
  if (!blob) throw new Error(`${rec.name} was not found next to the phone scans.`);
  assertReadable(blob.size);
  await assertWhole(blob, rec.sha256);
  const url = await toDataUrl(blob);
  let raw: string;
  try {
    raw = await callAIGateway(buildWalkroundPrompt(), [url], 'json', 'audio');
  } catch (e) {
    if ((e instanceof AllProvidersBusyError && e.tried.length === 0) || /No AI provider/i.test((e as Error)?.message ?? '')) throw new Error(NEEDS_KEY);
    throw e;
  }
  const result = parseWalkround(raw);
  // An empty answer is a bad read, not a silent recording: an error is never cached, so "Read now" or the next From Phone tries again.
  if (!result.transcript) throw new Error(NOTHING_HEARD);
  return result;
}

export const NOTHING_HEARD = 'Nothing was heard in this recording. Tap Read now to try again, or play it on the phone to check it has sound.';

export function cacheRecording(claim: ClaimData, rec: PhoneRecording, result: Walkround, readAt: string): { scanImport: NonNullable<ClaimData['scanImport']> } {
  const prev = claim.scanImport;
  return { scanImport: { at: prev?.at ?? '', decided: prev?.decided ?? {}, recordings: { ...prev?.recordings, [rec.sha256]: { readAt, name: rec.name, result } } } };
}
