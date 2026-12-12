import { describe, it, expect } from 'vitest';
import type { NonMotorClaim, ReportSection } from '@/types/non-motor';
import { newClaimFromTemplate } from '../../templates';
import { insertDraft } from '../apply';
import { isLockedSection } from '../locks';
import { parseSectionBlocks } from '../parse-answer';
import { buildMessage2 } from '../request-builder';
import { draftableSections } from '../locks';
import { MARINE_WRITING_RULES } from '../writing-rules';

const added: ReportSection = {
  key: 'custom-1', title: 'Survey of Carrier Vehicle', body: '<p>old</p>', format: 'html',
  included: true, money: false, draft: true,
};
const claim = (s: ReportSection): NonMotorClaim => {
  const c = newClaimFromTemplate('marine', {
    id: 'c1', ownerId: 'o1', insuredName: 'Test Traders', insurerName: 'Acme', ourRef: 'R1', now: 1,
  });
  return { ...c, sections: [...c.sections, s] };
};

describe('added sections', () => {
  it('is locked unless ticked', () => {
    expect(isLockedSection({ key: 'custom-1', money: false })).toBe(true);
    expect(isLockedSection({ key: 'custom-1', money: false, draft: false })).toBe(true);
    expect(isLockedSection({ key: 'custom-1', money: false, draft: true })).toBe(false);
  });
  it('never unlocks a built-in or money section', () => {
    for (const key of ['adequacyOfPacking', 'liabilityUnderPolicy', 'assessmentOfLoss', 'resultsRecommendation']) {
      expect(isLockedSection({ key, money: false, draft: true })).toBe(true);
    }
    expect(isLockedSection({ key: 'salvage', money: true, draft: true })).toBe(true);
    expect(isLockedSection({ key: 'custom-1', money: true, draft: true })).toBe(true);
  });
  it('a ticked one is asked for, parsed and inserted as plain text', () => {
    const c = claim(added);
    expect(buildMessage2(c)).toContain('custom-1 = Survey of Carrier Vehicle');
    expect(buildMessage2(c)).toContain('=== custom-1 ===');
    const blocks = parseSectionBlocks('=== custom-1 ===\nThe vehicle was not shown [F1].', draftableSections(c.sections), c.sections);
    expect(blocks).toEqual({ 'custom-1': 'The vehicle was not shown [F1].' });
    const out = insertDraft(c, 'custom-1', 'The vehicle was not shown.').sections.at(-1);
    expect(out).toEqual({ ...added, body: 'The vehicle was not shown.', format: undefined });
    expect(out).not.toHaveProperty('format');
  });
  it('an unticked one refuses a draft', () => {
    expect(() => insertDraft(claim({ ...added, draft: false }), 'custom-1', 'x')).toThrow('Section is locked to the surveyor');
  });
});

describe('writing rules', () => {
  it('name no firm', () => {
    expect(MARINE_WRITING_RULES).not.toContain('Diligent');
    expect(MARINE_WRITING_RULES).toContain('how a\nMarine (cargo transit) report is written');
  });
});
