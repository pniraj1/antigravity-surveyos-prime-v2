import { describe, it, expect } from 'vitest';
import { createBlankClaim } from '@/types';
import type { Walkround } from '../walkround';
import { MAX_RECORDING_BYTES, assertReadable, attachZipBlobs, cacheRecording, recordingsFromManifest, unreadRecordings, type PhoneRecording } from '../walkround-read';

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
  it('skips recordings already read', () => {
    const c = { ...blankSpot, scanImport: { at: '', decided: {}, recordings: { a: cached } } };
    expect(unreadRecordings(c, [rec('a', 1), rec('b', 2)]).map((r) => r.sha256)).toEqual(['b']);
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
  it('refuses a recording over 18 MB before any call', () => {
    expect(() => assertReadable(MAX_RECORDING_BYTES + 1)).toThrow('too long');
    expect(() => assertReadable(MAX_RECORDING_BYTES)).not.toThrow();
  });
});
