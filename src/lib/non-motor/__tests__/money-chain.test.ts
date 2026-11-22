import { describe, it, expect } from 'vitest';
import { toNumber, lineAmount, computeChain, formatRupees } from '../money-chain';
import type { LineItem, ChainStep } from '../../../types/non-motor';

const blank = { uom: '', claimedQty: 0, claimedRate: 0, assessedQty: 0, assessedRate: 0, remarks: '' };
const fixed = (id: string, claimed: number, assessed: number): LineItem => ({
  ...blank, id, particulars: id, claimedAmount: claimed, assessedAmount: assessed,
});
const excessStep = (o: Partial<Extract<ChainStep, { kind: 'excess' }>>): ChainStep => ({
  id: 'xs', kind: 'excess', label: 'Less: Excess', reason: 'Policy',
  flat: null, pct: null, of: 'running', base: null, min: null, ...o,
});

const lines: LineItem[] = [
  { id: '1', particulars: 'CRCA Sheet', uom: 'MT', claimedQty: 4.8, claimedRate: 63881.95, claimedAmount: null,
    assessedQty: 4.8, assessedRate: 63881.95, assessedAmount: null, remarks: '' },
  { ...blank, id: '2', particulars: 'IGST @18%', claimedAmount: 55194, assessedAmount: 0, remarks: 'ITC' },
  { ...blank, id: '3', particulars: 'Freight', claimedAmount: 75000, assessedAmount: 0 },
  { ...blank, id: '4', particulars: 'Insurance', claimedAmount: 26, assessedAmount: 0 },
  { ...blank, id: '5', particulars: 'Other', claimedAmount: 10000, assessedAmount: 0 },
];
const steps: ChainStep[] = [
  { id: 'bov', kind: 'add-pct', label: 'Add: 10%', pct: 10, reason: 'Basis of valuation' },
  { id: 'salv', kind: 'deduct-amount', label: 'Less: Salvage', amount: 144000, reason: '4,800 kg @ 30' },
  excessStep({ flat: 10000 }),
];

describe('computeChain', () => {
  it('automotive marine chain matches the printed report', () => {
    const r = computeChain(lines, steps, 'bov', { sumInsured: 0 });
    expect(Math.round(r.claimedTotal)).toBe(491539);
    expect(Math.round(r.grossAssessed)).toBe(337297);
    expect(Math.round(r.net)).toBe(183297);
    expect(r.negative).toBe(false);
  });

  it('excess pct with minimum uses the minimum', () => {
    const r = computeChain([fixed('a', 50000, 50000)], [excessStep({ pct: 0.5, min: 5000 })], null, { sumInsured: 0 });
    expect(r.rows[0].amount).toBe(-5000);
  });

  it('excess pct of sum insured', () => {
    const r = computeChain([fixed('a', 100000, 100000)], [excessStep({ pct: 1, of: 'sumInsured' })], null, { sumInsured: 2000000 });
    expect(r.rows[0].amount).toBe(-20000);
  });

  it('marker on deleted step falls back to line items', () => {
    const r = computeChain(lines, steps, 'gone', { sumInsured: 0 });
    expect(r.grossAssessed).toBe(r.assessedLinesTotal);
  });

  it('deduct-pct subtracts pct of running', () => {
    const s: ChainStep[] = [{ id: 'd', kind: 'deduct-pct', label: 'Dep', pct: 5, reason: 'x' }];
    const r = computeChain([fixed('a', 100000, 100000)], s, null, { sumInsured: 0 });
    expect(r.rows[0].amount).toBe(-5000);
    expect(r.rows[0].running).toBe(95000);
  });

  it('excess of base uses step.base', () => {
    const r = computeChain([fixed('a', 300000, 300000)], [excessStep({ pct: 0.5, of: 'base', base: 200000 })], null, { sumInsured: 0 });
    expect(r.rows[0].amount).toBe(-1000);
  });

  it('add-pct after the marker is not applied to claimedTotal', () => {
    const s: ChainStep[] = [
      { id: 'm', kind: 'deduct-amount', label: 'm', amount: 0, reason: 'x' },
      { id: 'late', kind: 'add-pct', label: 'late', pct: 10, reason: 'x' },
    ];
    const r = computeChain([fixed('a', 1000, 1000)], s, 'm', { sumInsured: 0 });
    expect(r.claimedTotal).toBe(1000);
  });

  it('salvage above assessed gives negative net', () => {
    const s: ChainStep[] = [{ id: 's', kind: 'deduct-amount', label: 'Salvage', amount: 5000, reason: 'x' }];
    const r = computeChain([fixed('a', 1000, 1000)], s, null, { sumInsured: 0 });
    expect(r.net).toBe(-4000);
    expect(r.negative).toBe(true);
  });
});

describe('helpers', () => {
  it('toNumber', () => {
    expect(toNumber('3,06,633')).toBe(306633);
    expect(toNumber('')).toBe(0);
    expect(toNumber('abc')).toBe(0);
    expect(toNumber(NaN)).toBe(0);
    expect(toNumber(12.5)).toBe(12.5);
    expect(toNumber('Rs. 25,00,000')).toBe(2500000);
    expect(toNumber('₹25,00,000')).toBe(2500000);
    expect(toNumber('-1,500.50')).toBe(-1500.5);
  });
  it('lineAmount prefers override', () => {
    expect(lineAmount(2, 3, null)).toBe(6);
    expect(lineAmount(2, 3, 10)).toBe(10);
  });
  it('formatRupees', () => {
    expect(formatRupees(183296.696)).toBe('1,83,297');
    expect(formatRupees(0)).toBe('0');
    expect(formatRupees(-4000)).toBe('-4,000');
    expect(formatRupees(-0.4)).toBe('0');
  });
});
