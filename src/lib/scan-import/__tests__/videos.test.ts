import { describe, it, expect } from 'vitest';
import { videosFromManifest, withVideoIds, type PhoneVideo } from '../videos';

const v = (path: string, kind: string) => ({ path, kind, seconds: 5, takenAt: '2026-12-05T11:05:00+05:30', sound: true });

describe('videosFromManifest', () => {
  it('keepsValidSortedVideos', () => {
    const out = videosFromManifest({ videos: [
      v('Videos/Final Video 2.mp4', 'final'), v('Videos/Spot Video 1.mp4', 'spot'),
      v('Videos/evil.mp4', 'spot'), v('Videos/../x.mp4', 'spot'), v('Videos/RI Video 1.mp4', 'x'),
    ] });
    expect(out.map((x) => x.name)).toEqual(['Spot Video 1.mp4', 'Final Video 2.mp4']);
    expect(out[0]).toMatchObject({ kind: 'spot', seconds: 5, sound: true });
  });
  it('noKeyGivesNone', () => {
    expect(videosFromManifest({})).toEqual([]);
    expect(videosFromManifest(null)).toEqual([]);
  });
});

describe('withVideoIds', () => {
  it('missingFileHasNoDriveId', () => {
    const vids = videosFromManifest({ videos: [v('Videos/Spot Video 1.mp4', 'spot'), v('Videos/Final Video 1.mp4', 'final')] });
    const out: PhoneVideo[] = withVideoIds(vids, [{ name: 'Videos/Spot Video 1.mp4', id: 's1' }]);
    expect(out[0].driveId).toBe('s1');
    expect(out[1].driveId).toBeUndefined();
  });
});
