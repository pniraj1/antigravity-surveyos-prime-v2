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

  it('non-marine uses the GIPSA slab on gross assessed', () => {
    const b = buildFeeBill('fire', 865000, { ...DEFAULT_FEE_INPUT, photos: 0, misc: 0, conveyancePerVisit: 0 }, S);
    expect(b.lines[0].amount).toBe(26213);
  });
});
