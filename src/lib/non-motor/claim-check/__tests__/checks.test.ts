import { describe, expect, it } from 'vitest';
import type { NonMotorClaim } from '@/types/non-motor';
import { checkSection, claimedTotal } from '../checks';
import type { Fact } from '../types';
import { okText } from '@/components/non-motor/claim-check/DraftRow';

const f = (id: string, value: string): Fact => ({ id, what: 'x', value, source: 's' });
const facts: Fact[] = [
  f('F1', 'Alpha'),
  f('F2', 'Beta'),
  f('F12', 'Gamma'),
  f('F20', 'Delta'),
  f('F52', '18/06/2026'),
  f('F60', '249804'),
  f('F77', 'damage seen'),
];
const ctx = { sectionKey: 'other', claimedTotal: null as number | null };
const first = (body: string, notes?: { seen: string; told: string; done: string }, c = ctx) =>
  checkSection(body, facts, notes, c)[0];

describe('checkSection', () => {
  it('ok when date matches cited fact', () => {
    const r = first('We visited on 18/06/2026 [F52].');
    expect(r.status).toBe('ok');
    expect(r.factIds).toEqual(['F52']);
  });
  it('drops missing id, no citation', () => {
    expect(first('Something happened [F99].').status).toBe('dropped');
    expect(first('Something happened.').status).toBe('dropped');
  });
  it('NO FACTS returns []', () => {
    expect(checkSection('NO FACTS — surveyor to write.', facts, undefined, ctx)).toEqual([]);
  });
  it('empty body returns []', () => {
    expect(checkSection('', facts, undefined, ctx)).toEqual([]);
    expect(checkSection('   \n ', facts, undefined, ctx)).toEqual([]);
  });
  it('ignores commas in numbers', () => {
    expect(first('Loss was 2,49,804 [F60].').status).toBe('ok');
    const bad = first('Loss was 3,00,000 [F60].');
    expect(bad.status).toBe('flagged');
    expect(bad.reason).toContain('300000');
  });
  it('flags a number not in the fact, naming it', () => {
    const r = first('Weight was 500 kg [F1].');
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain('500');
  });
  it('flags percent', () => {
    const r = first('Damage was 10% [F1].');
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain('percentage: surveyor to decide');
  });
  it('we observed needs notes.seen', () => {
    expect(first('We observed damage [F77].').status).toBe('flagged');
    expect(first('We observed damage [F77].', { seen: '', told: '', done: '' }).status).toBe('flagged');
    expect(first('We observed damage [F77].', { seen: 'cracked box', told: '', done: '' }).status).toBe('ok');
  });
  it('insuredsClaim allows claimedTotal only', () => {
    const c = { sectionKey: 'insuredsClaim', claimedTotal: 249804 };
    expect(first('The insured claimed Rs. 2,49,804 [F1].', undefined, c).status).toBe('ok');
    const r = first('The insured claimed Rs. 99,000 [F1].', undefined, c);
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain('99000');
  });
  it('parses adjacent and punctuated citations', () => {
    expect(first('Both agree [F1][F2].').factIds).toEqual(['F1', 'F2']);
    expect(first('Both agree [F1, F2.]').factIds).toEqual(['F1', 'F2']);
    expect(first('Both agree [F12, F20].').factIds).toEqual(['F12', 'F20']);
  });
  it('handles sentence without final period and multiple sentences', () => {
    const r = checkSection('First one [F1]. Second one [F2]', facts, undefined, ctx);
    expect(r).toHaveLength(2);
    expect(r.map((s) => s.status)).toEqual(['ok', 'ok']);
  });
});

describe('claimedTotal', () => {
  const claim = (lineItems: unknown[]) => ({ lineItems }) as unknown as NonMotorClaim;
  it('null with no items', () => {
    expect(claimedTotal(claim([]))).toBeNull();
  });
  it('sums amount ?? qty*rate', () => {
    expect(
      claimedTotal(
        claim([
          { claimedAmount: 100, claimedQty: 2, claimedRate: 9 },
          { claimedAmount: null, claimedQty: 2, claimedRate: 5 },
        ]),
      ),
    ).toBe(110);
  });
  it('returns the typed claimed total, even a 0 or with no items', () => {
    const typed = (claimed: number, lineItems: unknown[]) =>
      claimedTotal({ lineItems, totalOverrides: { claimed } } as unknown as NonMotorClaim);
    expect(typed(500, [{ claimedAmount: 100, claimedQty: 0, claimedRate: 0 }])).toBe(500);
    expect(typed(0, [])).toBe(0);
  });
});

describe('checkSection hardening', () => {
  const wordFacts: Fact[] = [...facts, f('F70', 'five lakh rupees')];
  const run = (body: string): ReturnType<typeof checkSection>[number] =>
    checkSection(body, wordFacts, undefined, ctx)[0];

  it('flags a figure hidden inside the citation brackets', () => {
    for (const body of [
      'Loss was Rs. 5,00,000 [F1: Rs 5,00,000].',
      'Loss was high [F1, 500000].',
    ]) {
      const r = run(body);
      expect(r.status).toBe('flagged');
      expect(r.reason).toContain('500000');
    }
  });
  it('flags a percent inside the brackets', () => {
    const r = run('Damage was heavy [F1, 10%].');
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain('percentage');
  });
  it('flags number words unless the cited fact has the word', () => {
    const r = run('Loss was Rs. five lakh [F1].');
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain('figure in words: lakh');
    expect(run('Loss was five lakh [F70].').status).toBe('ok');
    expect(run('Loss was two crore rupees [F70].').reason).toContain('crore');
    expect(run('Loss was 5 per cent [F1].').status).toBe('flagged');
  });
  it('allows whole-token matches only (date parts allowed, partial digits flagged)', () => {
    expect(run('Visit on 18 [F52].').status).toBe('ok');
    const r = run('Loss was 249 [F60].');
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain('249');
  });
});

describe('checkSection splits at citations, not full stops', () => {
  const sf: Fact[] = [f('F3', 'Invoice M3363-26 dated 22/07/2026'), f('F7', '2 boxes MZF4'), f('F1', 'A'), f('F2', 'B')];
  const run = (body: string): ReturnType<typeof checkSection> =>
    checkSection(body, sf, undefined, ctx);

  it('keeps abbreviations inside one sentence', () => {
    const r = run('As per Invoice No. M3363-26 dated 22/07/2026, M/s. MZF4 Fios Ltda. dispatched 2 boxes [F3, F7].');
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('ok');
    expect(r[0].factIds).toEqual(['F3', 'F7']);
  });
  it('two cited sentences give two', () => {
    const r = run('Dr. Rao came [F1]. Ltd. sent it [F2].');
    expect(r.map((s) => s.factIds)).toEqual([['F1'], ['F2']]);
  });
  it('trailing uncited text is one dropped sentence', () => {
    const r = run('Something plain with Ltd. in it');
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('dropped');
  });
});

describe('final review fixes: citation splits and we-observed', () => {
  const all = (b: string, notes?: { seen: string; told: string; done: string }) => checkSection(b, facts, notes, ctx);
  const seen = { seen: 'Cartons crushed', told: '', done: '' };
  it('C1: a sentence with two citation groups stays one sentence and is flagged as a whole', () => {
    const r = all('We observed that the outer box was crushed [F1] and the inner cartons were torn [F2].', { seen: '', told: '', done: '' });
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('flagged');
    expect(r[0].factIds).toEqual(['F1', 'F2']);
  });
  it('C1: flagged number in part 1 keeps the tail out of the ok set', () => {
    const r = all('The loss was 5,000 [F1] and the cartons were torn [F2].');
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('flagged');
    expect(r.filter((s) => s.status === 'ok').map((s) => s.text).join(' ')).toBe('');
  });
  it('C1: two normal sentences each with their own citation still split', () => {
    const r = all('Alpha is the insurer [F1]. Beta is the insured [F2].');
    expect(r.map((s) => s.text)).toEqual(['Alpha is the insurer [F1].', 'Beta is the insured [F2].']);
  });
  it('C2: everyday we-observed wordings are flagged with an empty Seen note', () => {
    for (const t of [
      'We also observed that the box was crushed [F1].',
      'We have noted torn cartons [F1].',
      'During our inspection, it was observed that cartons were torn [F1].',
      'On inspection the cartons were torn [F1].',
      'Our inspection revealed torn cartons [F1].',
    ]) expect(all(t, { seen: ' ', told: '', done: '' })[0].status, t).toBe('flagged');
  });
  it('C2: the same wordings are ok when the Seen note has text', () => {
    expect(all('We also observed that the box was crushed [F1].', seen)[0].status).toBe('ok');
    expect(all('During our inspection, it was observed that cartons were torn [F1].', seen)[0].status).toBe('ok');
  });
  it('C2: document facts and told-not-seen are not flagged', () => {
    expect(all('As per the Invoice, the value is Alpha [F1].')[0].status).toBe('ok');
    expect(all('We were informed by the consignee\'s representative [F1].')[0].status).toBe('ok');
  });
});

describe('abbreviation stop before a citation keeps the sentence whole', () => {
  const af: Fact[] = [f('F3', 'M/s. X'), f('F4', '5'), f('F7', 'INV-1'), f('F8', '2 Mar'), f('F9', 'torn')];
  const run = (b: string) => checkSection(b, af, { seen: '', told: '', done: '' }, ctx);
  it('Invoice No. [F7] dated 2 Mar [F8]. is one flagged sentence', () => {
    const r = run('We observed Invoice No. [F7] dated 2 Mar [F8].');
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('flagged');
  });
  it('M/s. [F3], and ... 5 [F4]. is one sentence, no ok fragment', () => {
    const r = run('We observed it was shipped to M/s. [F3], and the cartons were torn 5 [F4].');
    expect(r).toHaveLength(1);
    expect(r.some((s) => s.status === 'ok')).toBe(false);
  });
  it('abbreviation before citation then lower-case or digit continues', () => {
    expect(run('Sent by Pvt. [F3] and received [F4].')).toHaveLength(1);
    expect(run('Policy Ref. [F3] 12 was issued [F4].')).toHaveLength(1);
  });
  it('a stop before a citation never splits, even before a capital', () => {
    expect(run('It was torn. [F9] Then we left [F4].')).toHaveLength(1);
    expect(run('It was torn. [F9]')).toHaveLength(1);
  });
  it('closing stop after the citation still splits', () => {
    expect(run('Seen torn [F9]. We were informed B [F4].')).toHaveLength(2);
  });
  it('no catastrophic backtracking on a 100k paste', () => {
    const t0 = Date.now();
    const r = run('word '.repeat(20000));
    expect(r).toHaveLength(1);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
  it('no stray space before a comma after a citation', () => {
    const r = checkSection('Sent by Alpha [F1], M/s. A Ltd. dispatched it [F2].', facts, undefined, ctx);
    expect(r[0].text).toContain('[F1], M/s.');
    expect(r[0].text).not.toContain(' ,');
    expect(okText({ sentences: r } as never)).not.toContain(' ,');
  });
});

describe('no ok fragment from a stop before a citation', () => {
  const af: Fact[] = [f('F3', 'M/s. X'), f('F4', '5'), f('F7', 'INV-1'), f('F9', '9'), f('F10', '100')];
  it.each([
    'The value was Rs. [F10]/- and we observed the cartons torn [F9].',
    'We observed it was sent by M/s. [F3] (the consignor) and received [F4].',
    'We observed it at M/s. [F3] & Co. [F4].',
    'We observed Invoice No. [F7] Dated today [F4].',
    'We observed 5 Pkgs. [F4] were torn [F9].',
    'It was marked "Handle with care." [F4] and we observed it torn [F9].',
    'Sent by M/s. [F3] (per annex) noted [F99].',
  ])('%s', (body) => {
    const r = checkSection(body, af, { seen: '', told: '', done: '' }, ctx);
    expect(r).toHaveLength(1);
    expect(r[0].status).not.toBe('ok');
  });
  it('keeps the original spacing', () => {
    const r = checkSection("Sent by M/s. [F3]'s agent [F4].", af, undefined, ctx);
    expect(r[0].text).toContain("[F3]'s agent");
  });
});

describe('figures are checked against their own citation', () => {
  const pf: Fact[] = [f('F9', 'bags torn'), f('F10', 'Claim Rs 500000')];
  const run = (b: string) => checkSection(b, pf, undefined, ctx);
  it.each([
    'Cargo of 5,00,000 bags torn. [F9] Claim lodged for Rs 5,00,000. [F10]',
    'Cargo of 5,00,000 bags torn [F9]\nClaim lodged for Rs 5,00,000 [F10].',
  ])('no pooling: %s', (body) => {
    expect(run(body).some((s) => s.status === 'ok')).toBe(false);
  });
  it('a supported figure still passes', () => {
    expect(run('Bags torn. [F9] Claim lodged for Rs 5,00,000. [F10]')[0].status).toBe('ok');
  });
  it('a stop followed by lower-case text does not split', () => {
    expect(run('We observed Bill No. [F9]. shows torn bags [F9].')).toHaveLength(1);
  });
});

describe('format guard: percent words, we-observed forms, claimed total only', () => {
  const gf: Fact[] = [
    f('F1', 'CIF + 10 percent, per cent, percentage'),
    f('F2', 'torn'),
    f('F5', '2,94,804'),
    f('F6', '2,49,804 for 7 cartons on 18/06/2026'),
    f('F7', 'Policy 2101002126 invoice M3363-26'),
  ];
  const empty = { seen: '', told: '', done: '' };
  const run = (b: string, sectionKey = 'other', total: number | null = 249804, notes = empty) =>
    checkSection(b, gf, notes, { sectionKey, claimedTotal: total })[0];
  const claim = (b: string, total: number | null = 249804) => run(b, 'insuredsClaim', total);

  it.each(['percent', 'per cent', 'percentage', 'Percentages'])('flags %s even when the fact has it', (w) => {
    const r = run(`The basis of valuation is CIF plus 10 ${w} [F1].`);
    expect(r.status).toBe('flagged');
    expect(r.reason).toBe('percentage: surveyor to decide');
  });

  it.each([
    'We have seen the cartons torn [F2].',
    'We observe that the cartons are torn [F2].',
    'We see the cartons torn [F2].',
    'We notice the cartons are torn [F2].',
    'We find the cartons torn [F2].',
  ])('we-observed form: %s', (body) => {
    expect(run(body).reason).toContain('we observed');
    expect(run(body, 'other', null, { ...empty, seen: 'torn' }).status).toBe('ok');
  });

  it.each([
    'Rs. 2,94,804',
    'Rs 294804',
    'INR 2,94,804',
    '\u20B9294804',
    'US$ 294804',
    '$ 294804',
    'a sum of 294804/-',
    'a sum of 2,94,804',
    'a sum of 294804',
    'a sum of 2,94804',
    'a sum of 29,4804',
  ])('flags money that is not the claimed total: %s', (money) => {
    const r = claim(`The Insured claimed ${money} [F5].`);
    expect(r.status).toBe('flagged');
    expect(r.reason).toBe('amount 294804 is not the claimed total');
  });

  it('flags any money when the claimed total is unknown', () => {
    expect(claim('The Insured claimed Rs. 2,94,804 [F5].', null).reason).toBe('amount 294804 is not the claimed total');
  });
  it('total, quantity, date and identifiers keep passing', () => {
    expect(claim('The Insured claimed Rs. 2,49,804/- for 7 cartons on 18/06/2026 [F6].').status).toBe('ok');
    expect(claim('The claim is under Policy No. 2101002126 and invoice M3363-26 [F7].').status).toBe('ok');
  });
  it('stays fast on a long run of numbers', () => {
    const t0 = Date.now();
    claim(`${'12345 '.repeat(20000)}[F2].`);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
  it('other sections are unchanged', () => {
    expect(run('The value was Rs. 2,94,804 [F5].').status).toBe('ok');
  });
});

describe('impersonal observation wordings', () => {
  const of_: Fact[] = [f('F1', 'torn 10')];
  it.each([
    'It was seen that the cartons were torn [F1].',
    'The cartons were seen to be torn [F1].',
    'Upon inspection the cartons were torn [F1].',
    'Damage was 10 per-cent [F1].',
  ])('%s', (body) => {
    expect(checkSection(body, of_, undefined, ctx)[0].status).toBe('flagged');
  });
});
