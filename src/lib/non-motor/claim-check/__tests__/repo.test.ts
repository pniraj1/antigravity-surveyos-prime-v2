import { describe, it, expect, vi, beforeEach } from 'vitest';

const m = vi.hoisted(() => ({
  collection: vi.fn((..._a: unknown[]) => ({ col: true })),
  doc: vi.fn((..._a: unknown[]) => ({ doc: true })),
  query: vi.fn((..._a: unknown[]) => 'Q'),
  orderBy: vi.fn((..._a: unknown[]) => 'O'),
  limit: vi.fn((..._a: unknown[]) => 'L'),
  getDocs: vi.fn(),
  setDoc: vi.fn(),
}));
vi.mock('firebase/firestore', () => m);
vi.mock('@/lib/firebase/config', () => ({ db: 'DB' }));

import { latestClaimCheck, saveClaimCheck } from '../repo';
import type { ClaimCheckRun } from '../types';

const run = (id: string, createdAt: number, extra: Partial<ClaimCheckRun> = {}): ClaimCheckRun => ({
  id,
  createdAt,
  facts: [],
  doubts: [],
  questions: [],
  suggestion: null,
  drafts: [],
  ...extra,
});

beforeEach(() => vi.clearAllMocks());

describe('claim-check repo', () => {
  it('saves at users/{uid}/nonMotorClaims/{claimId}/claimChecks/{run.id}', async () => {
    await saveClaimCheck('u1', 'c1', run('r1', 5));
    expect(m.doc).toHaveBeenCalledWith('DB', 'users', 'u1', 'nonMotorClaims', 'c1', 'claimChecks', 'r1');
    expect(m.setDoc).toHaveBeenCalledTimes(1);
  });

  it('never sends undefined fields to setDoc', async () => {
    const r = run('r1', 5, { suggestion: { origin: undefined, evidence: 'e' } });
    await saveClaimCheck('u1', 'c1', r);
    const sent = m.setDoc.mock.calls[0][1] as ClaimCheckRun;
    expect(sent.suggestion).toEqual({ evidence: 'e' });
    expect(Object.keys(sent.suggestion ?? {})).not.toContain('origin');
  });

  it('latest returns null when there are no runs', async () => {
    m.getDocs.mockResolvedValue({ docs: [] });
    expect(await latestClaimCheck('u1', 'c1')).toBeNull();
    expect(m.collection).toHaveBeenCalledWith('DB', 'users', 'u1', 'nonMotorClaims', 'c1', 'claimChecks');
  });

  it('latest returns the run with the newest createdAt', async () => {
    m.getDocs.mockResolvedValue({
      docs: [{ data: () => run('old', 1) }, { data: () => run('new', 9) }],
    });
    expect((await latestClaimCheck('u1', 'c1'))?.id).toBe('new');
  });
});
