import { describe, it, expect } from 'vitest';
import {
  GIPSA_FALLBACK_SCHEDULE as S,
  DEFAULT_FEE_INPUT,
  computeGipsaFee,
  buildFeeBill,
} from '../fee-bill';

describe('computeGipsaFee', () => {
  it.each([
    [0, 0],
    [10600, 3000],
    [32041, 4806],
    [865000, 26213],
    [2205049, 50338],
  ])('basis %i -> %i', (basis, fee) => {
    expect(computeGipsaFee(basis, S)).toBe(fee);
  });
});

describe('buildFeeBill', () => {
  it('Automotive: marine, CGST+SGST', () => {
    const b = buildFeeBill('marine', 0, { ...DEFAULT_FEE_INPUT, photos: 20, gst: 'cgst-sgst' }, S);
    expect(b.subTotal).toBe(10700);
    expect(b.taxLines.map((l) => l.amount)).toEqual([963, 963]);
    expect(b.total).toBe(12626);
  });

  it('Chetan: marine, IGST', () => {
    const b = buildFeeBill('marine', 0, { ...DEFAULT_FEE_INPUT, photos: 8 }, S);
    expect(b.subTotal).toBe(10580);
    expect(b.taxLines.map((l) => l.amount)).toEqual([1904]);
    expect(b.total).toBe(12484);
    expect(b.lines.map((l) => l.label)).toEqual([
      'Professional fees',
      'Local conveyance (1 visit)',
      'Photographs (8 nos. @ ₹10)',
      'Misc. charges',
    ]);
  });

  it('feeOverride replaces the computed fee', () => {
    const b = buildFeeBill('marine', 0, { ...DEFAULT_FEE_INPUT, photos: 0, misc: 0, conveyancePerVisit: 0, feeOverride: 5000 }, S);
    expect(b.subTotal).toBe(5000);
  });

  it('override 0 keeps the professional-fee line; gst none adds no tax', () => {
    const b = buildFeeBill('marine', 0, { ...DEFAULT_FEE_INPUT, photos: 0, misc: 0, conveyancePerVisit: 0, feeOverride: 0, gst: 'none' }, S);
    expect(b.lines).toEqual([{ label: 'Professional fees', amount: 0 }]);
    expect(b.taxLines).toEqual([]);
    expect(b.total).toBe(0);
  });

  const bare = { ...DEFAULT_FEE_INPUT, photos: 0, misc: 0, conveyancePerVisit: 0 };

  it('an extra charge adds to sub total and tax', () => {
    const b = buildFeeBill('marine', 0, { ...bare, extras: [{ label: 'Lab test', amount: 1000 }] }, S);
    expect(b.lines.map((l) => l.label)).toEqual(['Professional fees', 'Lab test']);
    expect(b.subTotal).toBe(10000);
    expect(b.taxLines[0].amount).toBe(1800);
    expect(b.total).toBe(11800);
  });

  it('a deduction lowers the sub total before GST', () => {
    const b = buildFeeBill('marine', 0, { ...bare, deductions: [{ label: 'Advance', amount: 2000 }] }, S);
    expect(b.deductionLines).toEqual([{ label: 'Advance', amount: 2000 }]);
    expect(b.subTotal).toBe(7000);
    expect(b.taxLines[0].amount).toBe(1260);
    expect(b.total).toBe(8260);
  });

  it('blank extra and deduction rows are ignored', () => {
    const b = buildFeeBill('marine', 0, {
      ...bare,
      extras: [{ label: '', amount: 0 }],
      deductions: [{ label: '', amount: 0 }],
    }, S);
    expect(b.lines).toHaveLength(1);
    expect(b.deductionLines).toEqual([]);
    expect(b.subTotal).toBe(9000);
  });

  it('non-marine uses the GIPSA slab on gross assessed', () => {
    const b = buildFeeBill('fire', 865000, { ...DEFAULT_FEE_INPUT, photos: 0, misc: 0, conveyancePerVisit: 0 }, S);
    expect(b.lines[0].amount).toBe(26213);
  });
});

describe('typed rows edge cases', () => {
  it('drops a named row with no amount and never goes below nil', () => {
    const input = { ...DEFAULT_FEE_INPUT, misc: 0, conveyancePerVisit: 0, feeOverride: 100, gst: 'igst' as const,
      extras: [{ label: 'Lab test', amount: 0 }], deductions: [{ label: 'Advance', amount: 500 }] };
    const bill = buildFeeBill('marine', 0, input, S);
    expect(bill.lines.map((l) => l.label)).not.toContain('Lab test');
    expect(bill.subTotal).toBe(0);
    expect(bill.total).toBe(0);
  });
});
