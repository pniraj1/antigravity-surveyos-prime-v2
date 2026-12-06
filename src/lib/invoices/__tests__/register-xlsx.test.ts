import { describe, it, expect } from 'vitest';
import { registerRows } from '../register-xlsx';
import type { InvoiceDoc } from '@/types/invoice';

const inv834: InvoiceDoc = {
  id: 'a', number: 'DIS/26-27/834', numberKey: 'DIS_26-27_834', date: '2026-10-30', claimId: 'c', claimKind: 'nonMotor',
  claimLabel: 'X', insurer: 'ICICI Lombard', billTo: { office: 'o', address: 'a', gstin: '27AAACI7904G1ZN' },
  taxable: 27657, cgst: 2489, sgst: 2489, igst: 0, total: 32635, status: 'issued', issuedBy: 'e', history: [],
};

describe('registerRows', () => {
  it('uses GSTR-1 columns', () => {
    expect(registerRows([inv834])[0]).toEqual(['DIS/26-27/834', '30/10/2026', 'ICICI Lombard', '27AAACI7904G1ZN', 27657, 2489, 2489, 0, 32635, 'issued', '']);
  });
  it('carries the cancel reason', () => {
    expect(registerRows([{ ...inv834, status: 'cancelled', cancelReason: 'wrong claim' }])[0][10]).toBe('wrong claim');
  });
});
