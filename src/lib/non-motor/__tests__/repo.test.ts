import { describe, it, expect, vi, beforeEach } from 'vitest';

const m = vi.hoisted(() => ({
  collection: vi.fn((..._a: unknown[]) => ({ col: true })),
  doc: vi.fn((..._a: unknown[]) => ({ id: 'new-id' })),
  where: vi.fn((..._a: unknown[]) => 'W'),
  query: vi.fn((..._a: unknown[]) => 'Q'),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
}));
vi.mock('firebase/firestore', () => m);
vi.mock('@/lib/firebase/config', () => ({ db: 'DB' }));

import { createNonMotorClaim, getNonMotorClaim, listNonMotorClaims, saveNonMotorClaim } from '../repo';
import type { NonMotorClaim } from '@/types/non-motor';

beforeEach(() => vi.clearAllMocks());

describe('non-motor repo', () => {
  it('lists by department, newest updatedAt first', async () => {
    m.getDocs.mockResolvedValue({
      docs: [{ data: () => ({ id: 'a', updatedAt: 1 }) }, { data: () => ({ id: 'b', updatedAt: 9 }) }],
    });
    const out = await listNonMotorClaims('u1', 'marine');
    expect(m.collection).toHaveBeenCalledWith('DB', 'users', 'u1', 'nonMotorClaims');
    expect(m.where).toHaveBeenCalledWith('department', '==', 'marine');
    expect(out.map((c) => c.id)).toEqual(['b', 'a']);
  });

  it('save writes the claim with a fresh updatedAt', async () => {
    const claim = { id: 'c1', updatedAt: 1 } as NonMotorClaim;
    const saved = await saveNonMotorClaim('u1', claim);
    expect(saved.updatedAt).toBeGreaterThan(1);
    expect(m.setDoc).toHaveBeenCalledWith(expect.anything(), saved);
    expect(claim.updatedAt).toBe(1);
  });

  it('propagates setDoc rejection', async () => {
    m.setDoc.mockRejectedValueOnce(new Error('boom'));
    await expect(saveNonMotorClaim('u1', { id: 'c1' } as NonMotorClaim)).rejects.toThrow('boom');
  });

  it('get returns null for a missing doc', async () => {
    m.getDoc.mockResolvedValue({ exists: () => false });
    expect(await getNonMotorClaim('u1', 'x')).toBeNull();
  });

  it('create builds a marine claim owned by uid with the generated id', async () => {
    const c = await createNonMotorClaim('u1', 'marine', { insuredName: 'I', insurerName: 'N', ourRef: 'R' });
    expect(c).toMatchObject({ id: 'new-id', ownerId: 'u1', department: 'marine', insuredName: 'I' });
    expect(m.setDoc).toHaveBeenCalledWith(expect.anything(), c);
  });
});
