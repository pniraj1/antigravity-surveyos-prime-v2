import { describe, it, expect, vi } from 'vitest';
const drive = vi.hoisted(() => ({ listTree: vi.fn(), download: vi.fn() }));
vi.mock('../drive-source', () => drive);
const ai = vi.hoisted(() => ({ callAIGateway: vi.fn(), AllProvidersBusyError: class extends Error { tried: string[] = []; } }));
vi.mock('@/lib/ai/service', () => ai);
import { createBlankClaim } from '@/types';
import type { Walkround } from '../walkround';
import { sha256 } from '../import';
import { MAX_RECORDING_BYTES, NOTHING_HEARD, assertReadable, assertWhole, attachZipBlobs, cacheRecording, listenTo, recordingsFromDriveFolder, recordingsFromManifest, unreadRecordings, type PhoneRecording } from '../walkround-read';

const blankSpot = createBlankClaim('spot', 'private');
const emptyWalkround: Walkround = { transcript: '', fields: [], damageRows: [], partRows: [], unmapped: [] };
const rec = (sha: string, n: number): PhoneRecording => ({ path: `Recordings/Walk-round ${n}.m4a`, name: `Walk-round ${n}.m4a`, number: n, sha256: sha, seconds: 1, recordedAt: 't' });
const cached = { readAt: 't', name: 'Walk-round 1.m4a', result: emptyWalkround };

describe('walkround-read', () => {
  it('reads valid manifest recordings sorted by number', () => {
    const recs = recordingsFromManifest({ recordings: [
      { path: 'Recordings/Walk-round 2.m4a', seconds: 10, recordedAt: 't', sha256: 'b' },
      { path: 'Recordings/Walk-round 1.m4a', seconds: 5, recordedAt: 't', sha256: 'a' },
      { path: 'evil.exe', sha256: 'c' },
      { path: '../x.m4a', sha256: 'd' },
      { path: 'Recordings/Walk-round 3.m4a' }] });
    expect(recs.map((r) => r.number)).toEqual([1, 2]);
    expect(recs[0].name).toBe('Walk-round 1.m4a');
  });
  it('no recordings key gives none', () => expect(recordingsFromManifest({ files: [] })).toEqual([]));
  it('skips applied recordings, keeps read-but-not-applied ones (shown from cache)', () => {
    const c = { ...blankSpot, scanImport: { at: '', decided: {}, recordings: { a: { ...cached, appliedAt: 't' }, b: cached } } };
    expect(unreadRecordings(c, [rec('a', 1), rec('b', 2), rec('c', 3)]).map((r) => r.sha256)).toEqual(['b', 'c']);
  });
  it('reads recordings from a Drive phone folder manifest, with their file ids', async () => {
    drive.listTree.mockResolvedValue([
      { name: '_surveyos-scan.json', id: 'm' }, { name: 'Recordings/Walk-round 1.m4a', id: 'r1' }]);
    drive.download.mockResolvedValue(new Blob([JSON.stringify({ recordings: [{ path: 'Recordings/Walk-round 1.m4a', sha256: 'a', seconds: 3 }] })]));
    const out = await recordingsFromDriveFolder('f');
    expect(drive.listTree).toHaveBeenCalledWith('f');
    expect(drive.download).toHaveBeenCalledWith('m');
    expect(out.map((r) => [r.number, r.driveId])).toEqual([[1, 'r1']]);
  });
  it('a Drive folder without a manifest has no recordings', async () => {
    drive.listTree.mockResolvedValue([{ name: 'Recordings/Walk-round 1.m4a', id: 'r1' }]);
    drive.download.mockClear();
    expect(await recordingsFromDriveFolder('f')).toEqual([]);
    expect(drive.download).not.toHaveBeenCalled();
  });
  it('refuses a recording whose bytes do not match the manifest', async () => {
    const blob = new Blob(['whole']);
    await expect(assertWhole(blob, await sha256(blob))).resolves.toBeUndefined();
    await expect(assertWhole(new Blob(['who']), await sha256(blob))).rejects.toThrow('This recording is incomplete. Send it again from the phone.');
  });
  it('cacheRecording keeps decided and earlier recordings', () => {
    const c = { ...blankSpot, scanImport: { at: 'x', decided: { k: 'v' }, recordings: { a: cached } } };
    const out = cacheRecording(c, rec('b', 2), emptyWalkround, 't2').scanImport;
    expect(out.decided).toEqual({ k: 'v' });
    expect(Object.keys(out.recordings!)).toEqual(['a', 'b']);
    expect(out.recordings!.b).toEqual({ readAt: 't2', name: 'Walk-round 2.m4a', result: emptyWalkround });
  });
  it('attaches zip blobs under the root', async () => {
    const blob = new Blob(['x']);
    const out = await attachZipBlobs([rec('a', 1), rec('b', 2)], new Map([['Claim/Recordings/Walk-round 1.m4a', blob]]), 'Claim/');
    expect(out[0].blob).toBe(blob);
    expect(out[1].blob).toBeUndefined();
  });
  it('refuses a recording over 14 MB (fits the ~20 MB Gemini inline limit after base64) before any call', () => {
    expect(() => assertReadable(MAX_RECORDING_BYTES + 1)).toThrow('too long');
    expect(() => assertReadable(MAX_RECORDING_BYTES)).not.toThrow();
    expect(MAX_RECORDING_BYTES).toBe(14_000_000);
    expect(Math.ceil(MAX_RECORDING_BYTES / 3) * 4).toBeLessThan(20_000_000);
  });
  it('an empty answer from Gemini is an error (never cached as "nothing new"); a real one is returned', async () => {
    const blob = new Blob(['audio']);
    const r = { ...rec(await sha256(blob), 1), blob };
    vi.stubGlobal('FileReader', class { result = 'data:audio/mp4;base64,AA'; onload?: () => void; readAsDataURL() { this.onload?.(); } });
    ai.callAIGateway.mockResolvedValueOnce(JSON.stringify(emptyWalkround));
    await expect(listenTo(r)).rejects.toThrow(NOTHING_HEARD);
    ai.callAIGateway.mockResolvedValueOnce(JSON.stringify({ ...emptyWalkround, transcript: 'front bumper cracked' }));
    expect((await listenTo(r)).transcript).toBe('front bumper cracked');
  });
});
