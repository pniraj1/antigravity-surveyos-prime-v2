import { describe, expect, it } from 'vitest';
import { checkSection } from '../checks';
import type { Fact } from '../types';

const f = (id: string, value: string): Fact => ({ id, what: 'x', value, source: 's' });
const facts: Fact[] = [
  f('F1', '2 November 2026'),
  f('F2', 'INR 1,89,000'),
  f('F3', 'dispatched in November'),
  f('F4', '2/11/2026'),
  f('F5', '02-Nov-2026'),
  f('F6', 'November 2nd, 2026'),
  f('F7', '1,89,000.00'),
  f('F8', 'the box may 3 2026 times'),
];
const run = (body: string, sectionKey = 'other', claimedTotal: number | null = null) =>
  checkSection(body, facts, undefined, { sectionKey, claimedTotal })[0];

describe('a date written with the month in words', () => {
  it.each(['02/11/2026', '02-11-2026', '02.11.2026'])('accepts %s', (d) => {
    expect(run(`Dispatched on ${d} [F1].`).status).toBe('ok');
    expect(run(`Dispatched on [F1] ${d}.`).status).toBe('ok');
  });
  it.each(['F4', 'F5', 'F6'])('reads the date form of %s', (id) => {
    expect(run(`Dispatched on 02/11/2026 [${id}].`).status).toBe('ok');
  });
  it.each([
    ['03/11/2026', 'F1', '03'],
    ['02/10/2026', 'F1', '10'],
    ['02/11/2025', 'F1', '2025'],
    ['11/02/2026', 'F1', '02'],
    ['02/11/2026', 'F3', '02'],
    ['02/11-2026', 'F1', '02'],
  ])('still flags %s cited to %s', (d, id, num) => {
    const r = run(`Dispatched on ${d} [${id}].`);
    expect(r.status).toBe('flagged');
    expect(r.reason).toContain(`number ${num}`);
  });
  it('does not let another sentence’s date vouch', () => {
    const r = checkSection('Alpha [F1]. Sent on 02/11/2026 [F2].', facts, undefined, { sectionKey: 'other', claimedTotal: null });
    expect(r[1].status).toBe('flagged');
  });
  it('gives a bare month number or day no pass', () => {
    expect(run('There were 11 boxes [F1].').reason).toContain('number 11');
    expect(run('There were 11 boxes [F3].').reason).toContain('number 11');
    expect(run('There were 02 boxes [F1].').reason).toContain('number 02');
  });
  it('does not read the verb "may" as a month', () => {
    expect(run('Sent on 03/05/2026 [F8].').status).toBe('flagged');
  });
});

describe('a figure with .00', () => {
  it('is the same as the whole figure, either way round', () => {
    expect(run('The value was 1,89,000.00 [F2].').status).toBe('ok');
    expect(run('The value was 1,89,000 [F7].').status).toBe('ok');
    expect(run('Claimed Rs. 1,89,000.00 [F2].', 'insuredsClaim', 189000).status).toBe('ok');
  });
  it('still flags a different figure', () => {
    expect(run('The value was 1,98,000.00 [F2].').reason).toContain('198000');
    expect(run('The value was 1,89,000.50 [F2].').reason).toContain('189000.50');
  });
});

describe('.00 is dropped from money only', () => {
  const tf: Fact[] = [f('F1', 'Survey at 11.00 hrs'), f('F2', 'Clause 5.0 of policy'), f('F3', 'Rs. 50.00'), f('F4', '500.00')];
  const go = (body: string) => checkSection(body, tf, undefined, { sectionKey: 'other', claimedTotal: null })[0];
  it.each([
    ['There were 11 boxes [F1].', '11'],
    ['5 cartons were short [F2].', '5'],
  ])('flags an invented count: %s', (body, num) => {
    expect(go(body).reason).toBe(`number ${num} not in cited facts`);
  });
  it('keeps the time as written, and money either way', () => {
    expect(go('Survey was at 11.00 hrs [F1].').status).toBe('ok');
    expect(go('The fee was Rs. 50 [F3].').status).toBe('ok');
    expect(go('The weight was 500 kg [F4].').status).toBe('ok');
  });
});

describe('an added section takes no money', () => {
  const run1 = (body: string) => run(body, 'custom-abc', 189000);
  it.each(['Net payable is Rs. 1,89,000 [F2].', 'Net payable is 1,89,000.00 [F7].'])('flags %s', (body) => {
    const r = run1(body);
    expect(r.status).toBe('flagged');
    expect(r.reason).toBe('amount 189000: no money in an added section');
  });
  it('still allows dates and counts', () => {
    expect(run1('Dispatched on 02/11/2026 [F1].').status).toBe('ok');
  });
});
