import { describe, it, expect } from 'vitest';
import { newClaimFromTemplate } from '../../templates';
import { isLockedSection, draftableSections } from '../locks';
import { needsConfirm, insertDraft, confirmSuggestion } from '../apply';
import type { NonMotorClaim } from '@/types/non-motor';
import type { Suggestion } from '../types';

const fresh = (): NonMotorClaim =>
  newClaimFromTemplate('marine', {
    id: 'c1', ownerId: 'o1', insuredName: 'Test Traders', insurerName: 'Acme', ourRef: 'R1', now: 1,
  });

const clone = (c: NonMotorClaim): NonMotorClaim => JSON.parse(JSON.stringify(c)) as NonMotorClaim;

describe('needsConfirm', () => {
  it('is false for an empty or whitespace body and for an unknown key', () => {
    const claim = fresh();
    const key = draftableSections(claim.sections)[0].key;
    expect(needsConfirm(claim, key)).toBe(false);
    expect(needsConfirm(insertDraft(claim, key, '   '), key)).toBe(false);
    expect(needsConfirm(claim, 'nope')).toBe(false);
  });
  it('is true once the body has text', () => {
    const claim = fresh();
    const key = draftableSections(claim.sections)[0].key;
    expect(needsConfirm(insertDraft(claim, key, 'Some text'), key)).toBe(true);
  });
});

describe('insertDraft', () => {
  it('writes exactly that section body and nothing else, without mutating the input', () => {
    const claim = fresh();
    const before = clone(claim);
    for (const s of draftableSections(claim.sections)) {
      const out = insertDraft(claim, s.key, `draft for ${s.key}`);
      expect(out).not.toBe(claim);
      expect(out.sections).not.toBe(claim.sections);
      expect(claim).toEqual(before);
      out.sections.forEach((o, i) => {
        const orig = claim.sections[i];
        expect(o.included).toBe(orig.included);
        expect(o.body).toBe(o.key === s.key ? `draft for ${s.key}` : orig.body);
      });
      expect({ ...out, sections: [] }).toEqual({ ...claim, sections: [] });
    }
  });
  it('takes the format mark off the section it writes, since a draft is plain text', () => {
    const claim = fresh();
    const key = draftableSections(claim.sections)[0].key;
    const marked: NonMotorClaim = {
      ...claim,
      sections: claim.sections.map((s) => (s.key === key ? { ...s, body: '<p>old</p>', format: 'html' as const } : s)),
    };
    const out = insertDraft(marked, key, 'new').sections.find((s) => s.key === key);
    expect(out).not.toHaveProperty('format');
    expect(out?.body).toBe('new');
    expect(marked.sections.find((s) => s.key === key)?.format).toBe('html');
  });
  it('refuses every locked section', () => {
    const claim = fresh();
    const locked = claim.sections.filter((s) => isLockedSection(s));
    expect(locked.length).toBeGreaterThan(0);
    for (const s of locked) {
      expect(() => insertDraft(claim, s.key, 'x')).toThrow('Section is locked to the surveyor');
    }
  });
  it('refuses a custom- key and an unknown key', () => {
    const claim = fresh();
    expect(() => insertDraft(claim, 'custom-1', 'x')).toThrow('Section is locked to the surveyor');
    expect(() => insertDraft(claim, 'nope', 'x')).toThrow('Unknown section');
  });
  it('overwrites an existing body when called after confirmation', () => {
    const claim = fresh();
    const key = draftableSections(claim.sections)[0].key;
    const once = insertDraft(claim, key, 'first');
    expect(insertDraft(once, key, 'second').sections.find((s) => s.key === key)?.body).toBe('second');
  });
});

describe('confirmSuggestion', () => {
  const base: Suggestion = { evidence: 'e' };
  it('returns an equal claim when only origin is suggested', () => {
    const claim = fresh();
    expect(confirmSuggestion(claim, { ...base, origin: 'Import' })).toEqual(claim);
  });
  it('sets ending from the outcome and nothing else', () => {
    const claim = fresh();
    const settled = confirmSuggestion(claim, { ...base, outcome: 'Settled' });
    expect(settled.ending).toBe('settled');
    expect({ ...settled, ending: claim.ending }).toEqual(claim);
    const withdrawn = confirmSuggestion(claim, { ...base, outcome: 'Withdrawn', loss: 'Damage' });
    expect(withdrawn.ending).toBe('withdrawn');
    expect({ ...withdrawn, ending: claim.ending }).toEqual(claim);
  });
});
