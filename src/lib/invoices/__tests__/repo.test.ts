import { describe, it, expect } from 'vitest';
import { snapshotChanges, latestLive } from '../repo';
import type { InvoiceDoc } from '@/types/invoice';

const inv = { number: 'DIS/26-27/834', status: 'issued', taxable: 27657, cgst: 2489, sgst: 2489, igst: 0, total: 32635,
  billTo: { office: 'ICICI Lombard, Prabhadevi', address: 'Mumbai 400025', gstin: '27AAACI7904G1ZN' } } as InvoiceDoc;

describe('invoice repo helpers', () => {
  it('no change → null', () => {
    expect(snapshotChanges(inv, { taxable: 27657, cgst: 2489, sgst: 2489, igst: 0, total: 32635 }, inv.billTo)).toBeNull();
  });
  it('amount change is described', () => {
    expect(snapshotChanges(inv, { taxable: 28000, cgst: 2520, sgst: 2520, igst: 0, total: 33040 }, inv.billTo)).toContain('total 32635 → 33040');
  });
  it('billTo change is named', () => {
    const s = snapshotChanges(inv, inv, { ...inv.billTo, address: 'Elsewhere' });
    expect(s).toBe('billTo');
  });
  it('latestLive skips cancelled and compares numerically', () => {
    const l = [{ ...inv, number: 'DIS/26-27/99' }, { ...inv, number: 'DIS/26-27/100', status: 'cancelled' }, { ...inv, number: 'DIS/26-27/98' }];
    expect(latestLive(l as InvoiceDoc[])?.number).toBe('DIS/26-27/99');
  });
});

describe('remembered bill-to with a blank insurer', () => {
  it('is a no-op and never touches Firestore', async () => {
    const { getRememberedBillTo, rememberBillTo } = await import('../repo');
    const db = {} as never; // would throw if used
    expect(await getRememberedBillTo(db, 'f', '  ')).toBeNull();
    await expect(rememberBillTo(db, 'f', '', inv.billTo)).resolves.toBeUndefined();
  });
});
