import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  claims: new Map<string, { id: string; photos: { dataUrl: string; name: string; kind?: 'damage' | 'document'; w?: number; h?: number }[] }>(),
  openId: null as string | null,
  saveClaim: vi.fn(),
  shrink: vi.fn(),
}));

vi.mock('@/lib/storage/indexeddb', () => ({
  getClaim: vi.fn(async (id: string) => structuredClone(h.claims.get(id))),
  getClaimIds: vi.fn(async () => [...h.claims.keys()]),
  saveClaim: h.saveClaim,
  getCurrentUserId: () => 'me',
}));
vi.mock('@/lib/photos/download-drive-photos', () => ({ shrinkForClaim: h.shrink }));
vi.mock('@/stores/claim-store', () => ({
  useClaimStore: { getState: () => ({ currentClaim: h.openId ? { id: h.openId } : null }) },
}));

import { isOldDbName, applyShrunk, shrinkOldPhotos } from '../cleanup';

const PNG = 'data:image/png;base64,' + 'A'.repeat(1000);
const JPG = 'data:image/jpeg;base64,' + 'B'.repeat(100);

describe('isOldDbName', () => {
  it('matches only the shared DB and other sign-ins', () => {
    expect(isOldDbName('surveyos-v2', 'me')).toBe(true);
    expect(isOldDbName('surveyos-v2-other', 'me')).toBe(true);
    expect(isOldDbName('surveyos-v2-me', 'me')).toBe(false);
    expect(isOldDbName('surveyos-local-sync', 'me')).toBe(false);
    expect(isOldDbName('surveyos-reconciliation', 'me')).toBe(false);
    expect(isOldDbName('surveyos-v20', 'me')).toBe(false);
  });
  it('matches nothing when signed out', () => {
    expect(isOldDbName('surveyos-v2', null)).toBe(false);
    expect(isOldDbName('surveyos-v2-other', null)).toBe(false);
  });
});

describe('applyShrunk', () => {
  it('replaces only photos still equal to the PNG and only when smaller', () => {
    const done = new Map([
      [PNG, { dataUrl: JPG, w: 600, h: 400 }],
      ['data:image/png;base64,X', { dataUrl: JPG, w: 1, h: 1 }], // bigger result: keep original
    ]);
    const photos = [
      { dataUrl: PNG, name: 'a', w: 4000, h: 3000 },
      { dataUrl: 'data:image/png;base64,X', name: 'b' },
      { dataUrl: 'data:image/png;base64,changed', name: 'c' },
    ];
    const r = applyShrunk(photos, done);
    expect(r.shrunk).toBe(1);
    expect(r.savedBytes).toBe(PNG.length - JPG.length);
    expect(r.photos[0]).toEqual({ dataUrl: JPG, name: 'a', w: 600, h: 400 });
    expect(r.photos[1]).toBe(photos[1]);
    expect(r.photos[2]).toBe(photos[2]);
    expect(photos[0].dataUrl).toBe(PNG); // input untouched
  });
});

describe('shrinkOldPhotos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.claims.clear();
    h.openId = null;
    h.shrink.mockResolvedValue({ dataUrl: JPG, w: 600, h: 400 });
  });

  it('shrinks PNGs, keeps JPEGs, skips the open claim, preserves updatedAt', async () => {
    h.claims.set('c1', { id: 'c1', photos: [{ dataUrl: PNG, name: 'p', kind: 'document' }, { dataUrl: JPG, name: 'j' }] });
    h.claims.set('open', { id: 'open', photos: [{ dataUrl: PNG, name: 'p' }] });
    h.openId = 'open';
    const progress = vi.fn();
    const r = await shrinkOldPhotos(progress);
    expect(r).toEqual({ shrunk: 1, savedBytes: PNG.length - JPG.length, skippedOpen: true });
    expect(h.shrink).toHaveBeenCalledTimes(1);
    expect(h.shrink).toHaveBeenCalledWith(PNG, 'p', 'document');
    expect(h.saveClaim).toHaveBeenCalledTimes(1);
    const [saved, opts] = h.saveClaim.mock.calls[0];
    expect(saved.id).toBe('c1');
    expect(saved.photos[0].dataUrl).toBe(JPG);
    expect(saved.photos[1].dataUrl).toBe(JPG);
    expect(opts).toEqual({ preserveUpdatedAt: true });
    expect(progress).toHaveBeenLastCalledWith(2, 2);
  });

  it('does not write when the shrunk copy is not smaller', async () => {
    h.claims.set('c1', { id: 'c1', photos: [{ dataUrl: 'data:image/png;base64,X', name: 'p' }] });
    await shrinkOldPhotos(() => {});
    expect(h.saveClaim).not.toHaveBeenCalled();
  });

  it('does not overwrite a photo changed while shrinking', async () => {
    h.claims.set('c1', { id: 'c1', photos: [{ dataUrl: PNG, name: 'p' }] });
    h.shrink.mockImplementation(async () => {
      h.claims.set('c1', { id: 'c1', photos: [{ dataUrl: 'data:image/png;base64,new', name: 'p' }] });
      return { dataUrl: JPG, w: 600, h: 400 };
    });
    await shrinkOldPhotos(() => {});
    expect(h.saveClaim).not.toHaveBeenCalled();
  });
});
