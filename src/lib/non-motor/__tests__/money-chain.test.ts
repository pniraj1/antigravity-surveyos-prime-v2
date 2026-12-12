import { describe, it, expect } from 'vitest';
import { toNumber, lineAmount, computeChain, formatRupees } from '../money-chain';
import type { LineItem, ChainStep, TotalOverrides } from '../../../types/non-motor';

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
    const r = computeChain(lines, steps, 'bov', { sumInsured: 0, totals: undefined });
    expect(Math.round(r.claimedTotal)).toBe(491539);
    expect(Math.round(r.grossAssessed)).toBe(337297);
    expect(Math.round(r.net)).toBe(183297);
    expect(r.negative).toBe(false);
  });

  it('excess pct with minimum uses the minimum', () => {
    const r = computeChain([fixed('a', 50000, 50000)], [excessStep({ pct: 0.5, min: 5000 })], null, { sumInsured: 0, totals: undefined });
    expect(r.rows[0].amount).toBe(-5000);
  });

  it('excess pct of sum insured', () => {
    const r = computeChain([fixed('a', 100000, 100000)], [excessStep({ pct: 1, of: 'sumInsured' })], null, { sumInsured: 2000000, totals: undefined });
    expect(r.rows[0].amount).toBe(-20000);
  });

  it('marker on deleted step falls back to line items', () => {
    const r = computeChain(lines, steps, 'gone', { sumInsured: 0, totals: undefined });
    expect(r.grossAssessed).toBe(r.assessedLinesTotal);
  });

  it('deduct-pct subtracts pct of running', () => {
    const s: ChainStep[] = [{ id: 'd', kind: 'deduct-pct', label: 'Dep', pct: 5, reason: 'x' }];
    const r = computeChain([fixed('a', 100000, 100000)], s, null, { sumInsured: 0, totals: undefined });
    expect(r.rows[0].amount).toBe(-5000);
    expect(r.rows[0].running).toBe(95000);
  });

  it('excess of base uses step.base', () => {
    const r = computeChain([fixed('a', 300000, 300000)], [excessStep({ pct: 0.5, of: 'base', base: 200000 })], null, { sumInsured: 0, totals: undefined });
    expect(r.rows[0].amount).toBe(-1000);
  });

  it('add-pct after the marker is not applied to claimedTotal', () => {
    const s: ChainStep[] = [
      { id: 'm', kind: 'deduct-amount', label: 'm', amount: 0, reason: 'x' },
      { id: 'late', kind: 'add-pct', label: 'late', pct: 10, reason: 'x' },
    ];
    const r = computeChain([fixed('a', 1000, 1000)], s, 'm', { sumInsured: 0, totals: undefined });
    expect(r.claimedTotal).toBe(1000);
  });

  it('salvage above assessed gives negative net', () => {
    const s: ChainStep[] = [{ id: 's', kind: 'deduct-amount', label: 'Salvage', amount: 5000, reason: 'x' }];
    const r = computeChain([fixed('a', 1000, 1000)], s, null, { sumInsured: 0, totals: undefined });
    expect(r.net).toBe(-4000);
    expect(r.negative).toBe(true);
  });
});

describe('typed figures', () => {
  const items = [fixed('goods', 100000, 100000), fixed('duty', 6000, 6000)];
  const ten: ChainStep = { id: 'ten', kind: 'add-pct', label: 'Add: 10%', pct: 10, reason: 'x' };
  const half: ChainStep = { id: 'half', kind: 'deduct-pct', label: 'Less', pct: 50, reason: 'x' };
  const run = (steps: ChainStep[], totals?: TotalOverrides, gross: string | null = null) =>
    computeChain(items, steps, gross, { sumInsured: 0, totals });

  it('a typed step replaces the sum and feeds what follows', () => {
    const r = run([{ ...ten, override: 10000 }, half], undefined, 'ten');
    expect(r.rows[0]).toMatchObject({ amount: 10000, calc: 10600, running: 116000 });
    expect(r.grossAssessed).toBe(116000);
    expect(r.grossCalc).toBe(116000); // *Calc includes figures typed above it
    expect(r.rows[1]).toMatchObject({ amount: -58000, calc: -58000 });
    expect(r.net).toBe(58000);
  });

  it('a typed step does not change the claimed column', () => {
    expect(run([{ ...ten, override: 1 }], undefined, 'ten').claimedTotal).toBe(116600);
  });

  it('a typed addition is always an addition', () => {
    expect(run([{ ...ten, override: -500 }]).rows[0].amount).toBe(500);
  });

  it('a typed deduction is always a deduction', () => {
    const kinds: ChainStep[] = [
      { id: 's', kind: 'deduct-amount', label: 'Salvage', amount: 1, reason: 'x' },
      half,
      excessStep({ flat: 10000 }),
    ];
    for (const step of kinds) {
      for (const override of [-500, 500]) expect(run([{ ...step, override }]).rows[0].amount).toBe(-500);
    }
  });

  it('a typed 0 counts as typed', () => {
    const r = run([{ ...ten, override: 0 }]);
    expect(r.net).toBe(106000);
    expect(r.rows[0].calc).toBe(10600);
    expect(run([], { assessed: 0 }).assessedLinesTotal).toBe(0);
    expect(run([], { net: 0 }).net).toBe(0);
  });

  it('typed assessed total feeds the steps', () => {
    const r = run([ten], { assessed: 50000 });
    expect(r).toMatchObject({ assessedLinesTotal: 50000, assessedLinesCalc: 106000, net: 55000 });
    expect(r.rows[0].amount).toBe(5000);
  });

  it('typed gross restarts the running total', () => {
    const r = run([ten, half], { gross: 200000 }, 'ten');
    expect(r).toMatchObject({ grossAssessed: 200000, grossCalc: 116600, net: 100000 });
    expect(r.rows[1].amount).toBe(-100000);
  });

  it('typed gross is ignored with no gross step', () => {
    for (const marker of [null, 'gone']) {
      const r = run([ten], { gross: 999 }, marker);
      expect(r).toMatchObject({ grossAssessed: 106000, grossCalc: 106000, net: 116600 });
    }
  });

  it('typed net is the net, netCalc unchanged', () => {
    const r = run([ten], { net: -5 });
    expect(r).toMatchObject({ net: -5, netCalc: 116600, negative: true });
  });

  it('claimed override returns in claimedLinesTotal and loads from there', () => {
    const r = run([ten], { claimed: 200000 }, 'ten');
    expect(r).toMatchObject({ claimedLinesTotal: 200000, claimedLinesCalc: 106000, claimedTotal: 220000, net: 116600 });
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
