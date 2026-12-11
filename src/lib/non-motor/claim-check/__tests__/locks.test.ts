import { describe, it, expect } from 'vitest';
import { MARINE_TEMPLATE } from '../../templates/marine';
import { isLockedSection, draftableSections } from '../locks';

const sec = (key: string, money = false) => ({ key, money });

describe('isLockedSection', () => {
  it.each(['adequacyOfPacking', 'liabilityUnderPolicy', 'assessmentOfLoss', 'resultsRecommendation', 'custom-abc'])('locks %s', (key) => {
    expect(isLockedSection(sec(key))).toBe(true);
  });
  it('locks money sections (salvage, excess)', () => {
    expect(isLockedSection(sec('salvage', true))).toBe(true);
    expect(isLockedSection(sec('excess', true))).toBe(true);
  });
  it('does not lock insuredsClaim even though it is money', () => {
    expect(isLockedSection(sec('insuredsClaim', true))).toBe(false);
  });
  it('does not lock natureOfPacking', () => {
    expect(isLockedSection(sec('natureOfPacking'))).toBe(false);
  });
});

describe('draftableSections', () => {
  it('returns the 9 Marine draftable keys, no enclosures', () => {
    expect(draftableSections(MARINE_TEMPLATE.sections).map((s) => s.key)).toEqual([
      'natureOfPacking', 'packingConditionAtSurvey', 'natureExtentOfDamage', 'natureOfReceiptGivenToCarriers',
      'claimAgainstCarriers', 'supposedCause', 'scheduleCircumstancesOfLoss',
      'courseOfActionObservationsVerifications', 'insuredsClaim',
    ]);
  });
});
