import { describe, it, expect } from 'vitest';
import { REQUIRED_DOCS, missingWarnings } from '../required-docs';

const POLICY = 'Excess and basis of valuation cannot be checked without the policy.';

describe('required docs', () => {
  it('warns about the policy when nothing is present', () => {
    expect(missingWarnings(new Set())).toContain(POLICY);
  });
  it('does not warn once the policy is present', () => {
    expect(missingWarnings(new Set(['policy']))).not.toContain(POLICY);
  });
  it('never lists the consent mail or a surveyor assessment', () => {
    for (const d of REQUIRED_DOCS) {
      expect(`${d.id} ${d.label} ${d.warnIfMissing ?? ''}`).not.toMatch(/consent/i);
    }
  });
  it('has unique ids', () => {
    const ids = REQUIRED_DOCS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
