import { describe, it, expect, vi, beforeEach } from 'vitest';

const setDoc = vi.fn();
const getDoc = vi.fn();
const updateProfile = vi.fn();
vi.mock('firebase/firestore', () => ({
  doc: () => ({}),
  setDoc: (...a: unknown[]) => setDoc(...a),
  getDoc: (...a: unknown[]) => getDoc(...a),
  collection: () => ({}),
  query: () => ({}),
  where: () => ({}),
  getDocs: vi.fn(),
  runTransaction: vi.fn(),
  deleteField: () => '__DELETE__',
}));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('@/lib/firebase/sync-cursor', () => ({ applySkewMargin: (t: string | null) => t }));
vi.mock('@/stores/profile-store', () => ({
  useProfileStore: { getState: () => ({ profile: { allowedModules: ['fire'] }, updateProfile }) },
}));
vi.mock('@/lib/drive', () => ({ backupClaimToDrive: vi.fn() }));
vi.mock('sonner', () => ({ toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/storage/indexeddb', () => ({
  getAllClaims: vi.fn(), saveClaim: vi.fn(), setPushedAt: vi.fn(), addRecoveredClaim: vi.fn(),
  getAllPushedAt: vi.fn(), getTombstones: vi.fn(), getTombstoneIds: vi.fn(), removeTombstone: vi.fn(),
  deleteClaim: vi.fn(), applyRemoteDeletion: vi.fn(),
}));

import { pushProfileToCloud, pullProfileFromCloud } from '../sync';

beforeEach(() => vi.clearAllMocks());

describe('allowedModules is admin-only', () => {
  it('push strips a stale local allowedModules', async () => {
    await pushProfileToCloud('uid', { name: 'S', allowedModules: ['fire'] } as never);
    const written = setDoc.mock.calls[0][1] as Record<string, unknown>;
    expect(written).not.toHaveProperty('allowedModules');
    expect(written.name).toBe('S');
  });
  it('pull clears the local copy when the remote has none', async () => {
    getDoc.mockResolvedValue({ exists: () => true, data: () => ({ name: 'S' }) });
    await pullProfileFromCloud('uid');
    const updates = updateProfile.mock.calls[0][0] as Record<string, unknown>;
    expect('allowedModules' in updates).toBe(true);
    expect(updates.allowedModules).toBeUndefined();
  });
});
