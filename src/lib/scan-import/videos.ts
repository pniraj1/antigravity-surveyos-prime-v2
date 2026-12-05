/** Phone site videos: listed from the manifest's `videos` key and played from Drive. Never downloaded or imported as documents. */
import type { PhoneVideo } from '@/types/claim';
import { download, listTree, type ListedFile } from './drive-source';
import { MANIFEST_NAME } from './manifest';

export type { PhoneVideo };

const PATH = /^Videos\/((Spot|Final|RI) Video (\d+)\.mp4)$/;
const KIND = { Spot: 'spot', Final: 'final', RI: 'ri' } as const;
const ORDER = ['spot', 'final', 'ri'];

/** Valid manifest `videos` items only (path `Videos/<Kind> Video <n>.mp4`, kind matching), sorted by kind then number. */
export function videosFromManifest(manifest: unknown): PhoneVideo[] {
  const list = (manifest as { videos?: unknown } | null)?.videos;
  if (!Array.isArray(list)) return [];
  const out: (PhoneVideo & { n: number })[] = [];
  for (const r of list) {
    const m = typeof r?.path === 'string' ? PATH.exec(r.path) : null;
    if (!m || r.kind !== KIND[m[2] as keyof typeof KIND]) continue;
    out.push({ name: m[1], kind: r.kind, seconds: Number(r.seconds) || 0, takenAt: String(r.takenAt ?? ''), sound: r.sound === true, n: Number(m[3]) });
  }
  out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.n - b.n);
  return out.map(({ n: _n, ...v }) => v);
}

export function withVideoIds(videos: PhoneVideo[], listed: ListedFile[]): PhoneVideo[] {
  const ids = new Map(listed.map((f) => [f.name, f.id]));
  return videos.map((v) => ({ ...v, driveId: ids.get(`Videos/${v.name}`) }));
}

/** The videos in a phone folder on Drive, read from its manifest alone. */
export async function videosFromDriveFolder(folderId: string): Promise<PhoneVideo[]> {
  const listed = await listTree(folderId);
  const m = listed.find((l) => l.name === MANIFEST_NAME);
  if (!m) return [];
  return withVideoIds(videosFromManifest(JSON.parse(await (await download(m.id)).text())), listed);
}
