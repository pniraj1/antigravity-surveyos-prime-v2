import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseDoubts,
  parseFacts,
  parseQuestions,
  parseSectionBlocks,
  parseSuggestion,
} from '../parse-answer';

const fx = (n: string): string => readFileSync(join(__dirname, 'fixtures', n), 'utf8');
const SECTIONS = [
  { key: 'natureOfPacking', title: 'Nature of Packing' },
  { key: 'causeOfLoss', title: 'Cause of Loss' },
];

describe('parseFacts', () => {
  it('strips bullets and backticks', () => {
    expect(parseFacts('* F1 | Insurer name | `IFFCO` | `1. Claim Form.pdf`, p. 1')).toEqual([
      { id: 'F1', what: 'Insurer name', value: 'IFFCO', source: '1. Claim Form.pdf, p. 1' },
    ]);
  });
  it('ignores lines without F<number>, keeps duplicate IDs', () => {
    const r = parseFacts('hello | a | b | c\nF1 | a | b | c\nF1 | a2 | b2 | c2');
    expect(r.map((f) => f.what)).toEqual(['a', 'a2']);
  });
  it('handles empty and whitespace', () => {
    expect(parseFacts('')).toEqual([]);
    expect(parseFacts('  \n ')).toEqual([]);
  });
  it('handles messy fixture 1 (CRLF, bold, dash bullets)', () => {
    const r = parseFacts(fx('answer1.txt'));
    expect(r.map((f) => f.id)).toEqual(['F1', 'F2', 'F3', 'F3']);
    expect(r[1].value).toBe('MV Test Star');
  });
});

describe('parseDoubts / parseQuestions', () => {
  it('reads PART B only, with fact IDs', () => {
    const d = parseDoubts(fx('answer1.txt'));
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ n: 1, factIds: ['F1', 'F2', 'F3'], done: false, note: '' });
    expect(d[1].factIds).toEqual(['F3', 'F4']);
    expect(d[1].text).toContain('ask for the original');
  });
  it('reads PART C, skipping sub-headings', () => {
    expect(parseQuestions(fx('answer1.txt'))).toEqual([
      'Please share the original Bill of Lading.',
      'Who packed the cargo?',
      'Was the container sealed at pick-up?',
    ]);
  });
  it('doubts keep unindented plain continuation lines and their fact IDs', () => {
    const d = parseDoubts('PART B\n1. Date clash.\nThis matters because F54 differs.\n2. Other.');
    expect(d[0].text).toContain('This matters because');
    expect(d[0].factIds).toEqual(['F54']);
  });
  it('questions still ignore unindented sub-headings', () => {
    expect(parseQuestions('PART C\n1. Why?\nTo the Insured (M/s. Chetan Meditech)\n2. Who?')).toEqual(['Why?', 'Who?']);
  });
  it('works with no PART headings', () => {
    expect(parseDoubts('1. Odd date F5.')).toHaveLength(1);
    expect(parseQuestions('1. Why?')).toEqual(['Why?']);
  });
  it('empty input', () => {
    expect(parseDoubts('')).toEqual([]);
    expect(parseQuestions('   ')).toEqual([]);
    expect(parseDoubts(fx('answer2.txt'))).toEqual([]);
  });
});

describe('parseSuggestion', () => {
  it('reads all fields', () => {
    expect(parseSuggestion('ORIGIN: Import\nLOSS: Shortage\nOUTCOME: Settled\nEVIDENCE: AWB, BOE')).toEqual({
      origin: 'Import', loss: 'Shortage', outcome: 'Settled', evidence: 'AWB, BOE',
    });
  });
  it('null when no lines', () => {
    expect(parseSuggestion('nothing')).toBeNull();
    expect(parseSuggestion('')).toBeNull();
  });
  it('unknown value stays undefined', () => {
    expect(parseSuggestion('ORIGIN: Mars')?.origin).toBeUndefined();
  });
  it('"not clear" leaves the field undefined and keeps the others', () => {
    const s = parseSuggestion('ORIGIN: not clear\nLOSS: Damage\nOUTCOME: not clear\nEVIDENCE: x');
    expect(s).toEqual({ origin: undefined, loss: 'Damage', outcome: undefined, evidence: 'x' });
  });
  it('handles bold/backticks in fixture', () => {
    expect(parseSuggestion(fx('answer1.txt'))).toEqual({
      origin: 'Import', loss: 'Shortage', outcome: 'Settled', evidence: 'Bill of Lading, Survey Photos',
    });
  });
});

describe('parseSectionBlocks', () => {
  it('maps by key or title, case-insensitive', () => {
    expect(parseSectionBlocks('=== natureOfPacking ===\n a \n', SECTIONS)).toEqual({ natureOfPacking: 'a' });
    expect(parseSectionBlocks('=== nature of packing ===\r\nb\r\n', SECTIONS)).toEqual({ natureOfPacking: 'b' });
  });
  it('ignores outside text and unknown headers', () => {
    expect(parseSectionBlocks(fx('answer2.txt'), SECTIONS)).toEqual({
      natureOfPacking: '10 wooden cases, strapped.',
      causeOfLoss: 'Rain ingress during transit.',
    });
  });
  it('empty / no blocks', () => {
    expect(parseSectionBlocks('', SECTIONS)).toEqual({});
    expect(parseSectionBlocks('just text', SECTIONS)).toEqual({});
  });
});

describe('parseSectionBlocks: headings end a block', () => {
  const ALL = [
    { key: 'insuredsClaim', title: "Insured's Claim" },
    { key: 'assessmentOfLoss', title: 'Assessment of Loss' },
    { key: 'liabilityUnderPolicy', title: 'Liability Under Policy' },
  ];
  const DRAFT = ALL.slice(0, 1);
  it('discards text under a markdown heading or whole-line bold after a block', () => {
    const t = '=== insuredsClaim ===\nClaim is 5 [F1].\n## Assessment of Loss\nThe net loss is assessed at INR 2,49,804/- [F30].\n**Liability Under Policy**\nThe loss is admissible under the policy [F30].';
    expect(parseSectionBlocks(t, DRAFT, ALL)).toEqual({ insuredsClaim: 'Claim is 5 [F1].' });
  });
  it('a plain-line locked title ends the block', () => {
    const t = '=== insuredsClaim ===\nClaim is 5 [F1].\nLiability Under Policy:\nAdmissible [F30].\n=== insuredsClaim ===\nAgain [F2].';
    expect(parseSectionBlocks(t, DRAFT, ALL)).toEqual({ insuredsClaim: 'Again [F2].' });
  });
  it('an unknown === header discards following text', () => {
    expect(parseSectionBlocks('=== insuredsClaim ===\na\n=== other ===\nb', DRAFT, ALL)).toEqual({ insuredsClaim: 'a' });
  });
});
