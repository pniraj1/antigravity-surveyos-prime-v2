import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PhoneVideosCard } from '../PhoneVideosCard';
import type { PhoneVideo } from '@/types/claim';

// renderToStaticMarkup reads zustand's initial snapshot, so serve the claim from a mock.
let claim: { phoneVideos?: PhoneVideo[] } | null = null;
vi.mock('@/stores/claim-store', () => ({
  useClaimStore: (sel: (s: { currentClaim: typeof claim }) => unknown) => sel({ currentClaim: claim }),
}));

const final1: PhoneVideo = { name: 'Final Video 1.mp4', kind: 'final', seconds: 74, takenAt: '2026-12-05T11:05:00+05:30', sound: false, driveId: 'abc 1' };
const spot1: PhoneVideo = { name: 'Spot Video 1.mp4', kind: 'spot', seconds: 5, takenAt: '2026-12-05T09:00:00+05:30', sound: true, driveId: 's1' };

function show(videos?: PhoneVideo[]): string {
  claim = { phoneVideos: videos };
  return renderToStaticMarkup(<PhoneVideosCard />);
}

describe('PhoneVideosCard', () => {
  it('noVideosNoCard', () => {
    expect(show(undefined)).toBe('');
    expect(show([])).toBe('');
  });

  it('rowShowsLengthDateAndMute', () => {
    const html = show([final1]);
    expect(html).toContain('Videos (from phone · not printed)');
    expect(html).toContain('Final Video 1');
    expect(html).toContain('1:14');
    expect(html).toContain('05 Dec 11:05');
    expect(html).toContain('🔇');
    expect(html).toContain('https://drive.google.com/file/d/abc%201/view');
    expect(html).toContain('aria-label="Play Final Video 1 on Google Drive"');
  });

  it('groupsInOrder', () => {
    const html = show([final1, spot1]);
    expect(html.indexOf('Spot')).toBeLessThan(html.indexOf('Final'));
    expect(html).not.toContain('RI</');
  });

  it('missingDriveIdHasNoLink', () => {
    const html = show([{ ...final1, driveId: undefined }]);
    expect(html).toContain('Not on Drive yet');
    expect(html).not.toContain('drive.google.com');
  });
});
