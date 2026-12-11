import { describe, it, expect } from 'vitest';
import { newClaimFromTemplate } from '../../templates';
import { draftableSections } from '../locks';
import { parseSectionBlocks } from '../parse-answer';
import { buildMessage1, buildMessage2 } from '../request-builder';
import type { NonMotorClaim } from '@/types/non-motor';

const fresh = (): NonMotorClaim =>
  newClaimFromTemplate('marine', {
    id: 'c1', ownerId: 'o1', insuredName: 'Test Traders', insurerName: 'Acme', ourRef: 'R1', now: 1,
  });

const keysIn = (msg: string): string[] =>
  Array.from(msg.matchAll(/^=== (\S+) ===/gm)).map((m) => m[1]);

describe('buildMessage1', () => {
  const m1 = buildMessage1();
  it('asks for all four parts and the report-type lines', () => {
    for (const s of ['PART A', 'PART B', 'PART C', 'PART D', 'ORIGIN:', 'LOSS:', 'OUTCOME:', 'EVIDENCE:']) {
      expect(m1).toContain(s);
    }
  });
  it('asks for fact lines, the three question groups and the site notes', () => {
    expect(m1).toContain('F<n> | what | value | source');
    for (const s of ['To the Insured', 'To the Carrier', 'To the Insurer', 'Seen', 'Told', 'Done']) {
      expect(m1).toContain(s);
    }
  });
  it('says no assessment exists yet', () => {
    expect(m1).toContain('No assessment, excess amount or net figure exists yet');
  });
});

describe('buildMessage2', () => {
  const claim = fresh();
  const m2 = buildMessage2(claim);
  it('has one block per draftable key and none for locked ones', () => {
    const expected = draftableSections(claim.sections).map((s) => s.key);
    expect(keysIn(m2)).toEqual(expected);
    for (const k of ['adequacyOfPacking', 'assessmentOfLoss', 'salvage', 'excess', 'liabilityUnderPolicy', 'resultsRecommendation', 'enclosures']) {
      expect(keysIn(m2)).not.toContain(k);
    }
  });
  it('lists titles beside the keys', () => {
    for (const s of draftableSections(claim.sections)) expect(m2).toContain(s.title);
  });
  it('skips a custom section', () => {
    const extra = { ...claim.sections[0], key: 'custom-x', title: 'Custom X' };
    const withCustom = buildMessage2({ ...claim, sections: [...claim.sections, extra] });
    expect(keysIn(withCustom)).not.toContain('custom-x');
    expect(withCustom).not.toContain('Custom X');
  });
  it('carries the v2 rules', () => {
    for (const s of [
      "No rupee or dollar figures anywhere except in Insured's Claim",
      'NO FACTS — surveyor to write.',
      'Supposed Cause is ONE line',
      'most 1 to 3 sentences',
      'doubts, mismatches or questions',
      'Write only the sections listed above; add no other section.',
      'Do not write an Assessment of Loss',
      'No text outside the blocks',
      '[F12, F20]',
      'seen by us',
      'told to us',
      'from a document',
      'ONLY for things in the surveyor\'s Seen notes',
    ]) {
      expect(m2).toContain(s);
    }
  });
  it('allows quantities, counts, weights and dates', () => {
    expect(m2).toContain('Only money amounts');
    expect(m2).toContain('quantities, counts, weights and dates are fine');
  });
  it('keeps the header of an empty section', () => {
    expect(m2).toContain('keep its === key === header and put the line below it');
    expect(m2).toContain('never leave a block out');
  });
  it('must be used in the same chat as the first answer', () => {
    expect(m2).toContain('SAME chat as your first answer');
    expect(m2).toContain('fact IDs (F1, F2 ...) from your previous answer in this chat');
  });
  it('round-trips through parseSectionBlocks', () => {
    const secs = draftableSections(claim.sections);
    const answer = keysIn(m2).map((k) => `=== ${k} ===\ntext for ${k} [F1]`).join('\n');
    const parsed = parseSectionBlocks(answer, secs);
    expect(Object.keys(parsed)).toEqual(secs.map((s) => s.key));
    expect(parsed.supposedCause).toBe('text for supposedCause [F1]');
  });
});

describe('both messages', () => {
  it.each([buildMessage1(), buildMessage2(fresh())])('are clean text', (m) => {
    expect(m.length).toBeGreaterThan(100);
    expect(m).not.toContain('undefined');
    expect(m).not.toContain('Consent');
  });
});

describe('wording fixes round 2', () => {
  const m1 = buildMessage1();
  const m2 = buildMessage2(fresh());
  it('message 2 has no excess rule and forbids extra sections', () => {
    expect(m2).not.toContain('Excess:');
    expect(m2).not.toContain('excess WORDING');
    expect(m2).toContain('add no other section');
    expect(m2).toContain('Calculate nothing.');
    expect(m2).not.toContain('Calculate nothing else');
  });
  it('message 1 allows "not clear" and is source-title independent', () => {
    expect(m1).toContain('ORIGIN: domestic, import or not clear');
    expect(m1).toContain('LOSS: damage, shortage, non-delivery or not clear');
    expect(m1).toContain('OUTCOME: settled, withdrawn or not clear');
    expect(m1).toContain('Follow the writing-rules source in this notebook.');
    expect(m1).not.toContain('Marine survey report — writing rules');
  });
  it('message 1 puts each numbered item on its own line', () => {
    expect(m1.match(/own new line \(never put two numbered items on one line\)/g)).toHaveLength(2);
  });
});

describe('final review fixes', () => {
  it('I3: message 1 says examples give no facts', async () => {
    const { buildMessage1 } = await import('../request-builder');
    expect(buildMessage1()).toContain('Use ONLY the sources in this notebook. Follow the writing-rules source in this notebook.\nThe finished reports and the writing rules are examples of style from other claims. Take no facts from them.');
  });
});
