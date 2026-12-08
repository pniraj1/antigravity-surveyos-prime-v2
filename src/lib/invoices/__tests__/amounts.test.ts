import { describe, it, expect } from 'vitest';
import { nonMotorInvoiceAmounts } from '@/lib/non-motor/fee-bill';
import { motorFeeTotals, motorInvoiceAmounts } from '@/lib/reports/spot-fee-bill-builder';
import type { ClaimData } from '@/types/claim';

const claim = { feeBill: { professionalFee: 1001, includeGST: true } } as unknown as ClaimData;

describe('invoice amounts', () => {
  it('non-motor CGST+SGST matches the printed bill (Diligent DIS/26-27/834)', () => {
    const bill = { lines: [], deductionLines: [], subTotal: 27657, taxLines: [{ label: 'CGST @ 9%', amount: 2489 }, { label: 'SGST @ 9%', amount: 2489 }], total: 32635 };
    expect(nonMotorInvoiceAmounts(bill, 'cgst-sgst')).toEqual({ taxable: 27657, cgst: 2489, sgst: 2489, igst: 0, total: 32635 });
  });
  it('non-motor IGST (DIS/26-27/828)', () => {
    const bill = { lines: [], deductionLines: [], subTotal: 10580, taxLines: [{ label: 'IGST @ 18%', amount: 1904 }], total: 12484 };
    expect(nonMotorInvoiceAmounts(bill, 'igst')).toEqual({ taxable: 10580, cgst: 0, sgst: 0, igst: 1904, total: 12484 });
  });
  it('non-motor with no GST', () => {
    const bill = { lines: [], deductionLines: [], subTotal: 500, taxLines: [], total: 500 };
    expect(nonMotorInvoiceAmounts(bill, 'none')).toEqual({ taxable: 500, cgst: 0, sgst: 0, igst: 0, total: 500 });
  });
  it('motor splits GST so the halves add up', () => {
    const a = motorInvoiceAmounts(claim);
    expect(a.cgst + a.sgst).toBeCloseTo(motorFeeTotals(claim).gst, 2);
    expect(a.igst).toBe(0);
    expect(a.taxable).toBe(1001);
  });
  const r2 = (n: number) => Math.round(n * 100) / 100;
  it.each([1001, 3333])('motor CGST equals SGST with no float noise (subTotal %i)', (fee) => {
    const a = motorInvoiceAmounts({ feeBill: { professionalFee: fee, includeGST: true } } as unknown as ClaimData);
    expect(a.cgst).toBe(a.sgst);
    for (const v of [a.taxable, a.cgst, a.sgst, a.total]) expect(v).toBe(r2(v));
    expect(a.total).toBe(r2(a.taxable + a.cgst + a.sgst));
  });
  it('motor with GST off has no tax', () => {
    const a = motorInvoiceAmounts({ feeBill: { professionalFee: 1001, includeGST: false } } as unknown as ClaimData);
    expect(a).toEqual({ taxable: 1001, cgst: 0, sgst: 0, igst: 0, total: 1001 });
  });
});
