/** Phone walk-round recordings: find them (manifest, zip or Drive), read each once with Gemini, cache on the claim. */
import type { ClaimData } from '@/types';
import { callAIGateway, AllProvidersBusyError } from '@/lib/ai/service';
import { buildWalkroundPrompt, parseWalkround, type Walkround } from './walkround';
import { download, listTree } from './drive-source';

export interface PhoneRecording {
  path: string; name: string; number: number; sha256: string; seconds: number; recordedAt: string;
  blob?: Blob; driveId?: string;
}

export const MAX_RECORDING_BYTES = 18 * 1024 * 1024;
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

export const unreadRecordings = (claim: ClaimData, recs: PhoneRecording[]): PhoneRecording[] =>
  recs.filter((r) => !claim.scanImport?.recordings?.[r.sha256]);

export async function attachZipBlobs(recs: PhoneRecording[], files: Map<string, Blob>, root: string): Promise<PhoneRecording[]> {
  return recs.map((r) => ({ ...r, blob: files.get(root + r.path) ?? r.blob }));
}

export async function attachDriveIds(recs: PhoneRecording[], folderId: string): Promise<PhoneRecording[]> {
  if (!recs.length) return recs;
  const ids = new Map((await listTree(folderId)).map((f) => [f.name, f.id]));
  return recs.map((r) => ({ ...r, driveId: ids.get(r.path) ?? r.driveId }));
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

const NEEDS_KEY = 'Reading a walk-round needs a Gemini key (Flash or Flash-Lite) in Profile → AI.';

/** Sends one recording to Gemini and parses the answer. I/O: not unit-tested. */
export async function listenTo(rec: PhoneRecording): Promise<Walkround> {
  const blob = rec.blob ?? (rec.driveId ? await download(rec.driveId) : null);
  if (!blob) throw new Error(`${rec.name} was not found next to the phone scans.`);
  assertReadable(blob.size);
  const url = await toDataUrl(blob);
  let raw: string;
  try {
    raw = await callAIGateway(buildWalkroundPrompt(), [url], 'json', 'audio');
  } catch (e) {
    if ((e instanceof AllProvidersBusyError && e.tried.length === 0) || /No AI provider/i.test((e as Error)?.message ?? '')) throw new Error(NEEDS_KEY);
    throw e;
  }
  return parseWalkround(raw);
}

export function cacheRecording(claim: ClaimData, rec: PhoneRecording, result: Walkround, readAt: string): { scanImport: NonNullable<ClaimData['scanImport']> } {
  const prev = claim.scanImport;
  return { scanImport: { at: prev?.at ?? '', decided: prev?.decided ?? {}, recordings: { ...prev?.recordings, [rec.sha256]: { readAt, name: rec.name, result } } } };
}
