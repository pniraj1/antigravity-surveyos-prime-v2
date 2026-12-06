import { describe, it, expect } from 'vitest';
import { todayIST, fyStart, invoicePrompt, guessNewFyNumber, gstinLooksValid, suggestGstMode } from '../invoice-rules';

it('todayIST uses India time', () => {
  expect(todayIST(new Date('2026-12-06T20:00:00Z'))).toBe('2026-12-07');
});
it('fyStart', () => {
  expect(fyStart('2026-11-14')).toBe('2026-04-01');
  expect(fyStart('2027-02-01')).toBe('2026-04-01');
  expect(fyStart('2027-04-01')).toBe('2027-04-01');
});
describe('invoicePrompt', () => {
  const at = (iso: string) => ({ toDate: () => new Date(iso) });
  it('asks for the first number when there is no counter', () => {
    expect(invoicePrompt(undefined, '2026-12-06')).toBe('first');
  });
  it('asks at a new financial year', () => {
    expect(invoicePrompt({ last: 'DIS/26-27/872', lastAt: at('2027-03-30T10:00:00Z') }, '2027-04-02')).toBe('new-fy');
  });
  it('does not ask inside the same year, or when a next number is already set', () => {
    expect(invoicePrompt({ last: 'DIS/26-27/872', lastAt: at('2026-11-14T10:00:00Z') }, '2026-12-06')).toBeNull();
    expect(invoicePrompt({ next: 'DIS/27-28/001' }, '2027-04-02')).toBeNull();
  });
  it('does not ask when last has no lastAt', () => {
    expect(invoicePrompt({ last: 'DIS/26-27/872' }, '2027-04-02')).toBeNull();
  });
});
it('guessNewFyNumber', () => {
  expect(guessNewFyNumber('DIS/26-27/872')).toBe('DIS/27-28/001');
  expect(guessNewFyNumber('INV/2026-27/0450')).toBe('INV/2027-28/0001');
  expect(guessNewFyNumber('RKA/45')).toBe('RKA/01');
});
it('gstinLooksValid', () => {
  expect(gstinLooksValid('27AAACI7904G1ZN')).toBe(true);
  expect(gstinLooksValid('27AAACI7904G1Z')).toBe(false);
});
it('suggestGstMode', () => {
  expect(suggestGstMode('27AAHCD4859J1Z6', '27AAACI7904G1ZN')).toBe('cgst-sgst');
  expect(suggestGstMode('27AAHCD4859J1Z6', '24AAACI7573H1ZI')).toBe('igst');
  expect(suggestGstMode('', '24AAACI7573H1ZI')).toBeNull();
});
