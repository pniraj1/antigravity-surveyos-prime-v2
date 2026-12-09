import { describe, it, expect } from 'vitest';
import { withClaim } from '../useClaimsLoader';
import type { ClaimData } from '@/types';

const claim = (id: string, updatedAt: string, reg = '') =>
  ({ id, updatedAt, vehicle: { registrationNumber: reg } } as unknown as ClaimData);

describe('withClaim', () => {
  it('replaces the saved claim row and keeps newest first', () => {
    const list = [claim('a', '2026-12-03'), claim('b', '2026-12-02')].map((c) => withClaim([], c)[0]);
    const out = withClaim(list, claim('b', '2026-12-09', 'MH01AB1234'));
    expect(out.map((r) => r.id)).toEqual(['b', 'a']);
    expect(out[0].vehicleNo).toBe('MH01AB1234');
    expect(out).toHaveLength(2);
  });

  it('adds a claim that was not in the list', () => {
    expect(withClaim([], claim('n', '2026-12-09')).map((r) => r.id)).toEqual(['n']);
  });
});
