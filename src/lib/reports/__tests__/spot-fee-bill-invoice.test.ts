import { describe, it, expect } from 'vitest';
import { buildSpotFeeBillHTML } from '../spot-fee-bill-builder';
import type { InvoiceDoc } from '@/types/invoice';

const claim: any = {
  reportNo: 'R-1',
  reportDate: '2026-11-30',
  vehicle: { registrationNumber: 'MH12AB1234' },
  policy: { insurerName: 'NIA' },
  feeBill: { professionalFee: 2500, billDate: '2026-11-30' },
};
const profile: any = { name: 'Test Surveyor' };
const inv = { number: 'DIS/26-27/900', date: '2026-12-01', status: 'issued' } as InvoiceDoc;

describe('motor fee bill invoice', () => {
  it('no invoice -> DRAFT row', () => {
    expect(buildSpotFeeBillHTML(claim, { ...profile, useInvoiceSeries: true })).toMatch(/Invoice No\.[\s\S]*DRAFT/);
  });
  it('series off -> one Report / Invoice No. row, no DRAFT', () => {
    const html = buildSpotFeeBillHTML(claim, profile);
    expect(html).toContain('Report / Invoice No.');
    expect(html).toContain('R-1');
    expect(html).not.toContain('DRAFT');
    expect(html).not.toMatch(/>Invoice No\.</);
  });
  it('series off but invoice issued -> still prints it', () => {
    const html = buildSpotFeeBillHTML(claim, profile, inv);
    expect(html).toContain('DIS/26-27/900');
    expect(html).not.toContain('Report / Invoice No.');
  });
  it('invoice -> number and its date', () => {
    const html = buildSpotFeeBillHTML(claim, profile, inv);
    expect(html).toContain('DIS/26-27/900');
    expect(html).toContain('01/12/2026');
  });
  it('no invoice keeps the bill date as before', () => {
    expect(buildSpotFeeBillHTML(claim, profile)).toContain('30.11.2026');
  });
  it('prints bill-to office, address and GSTIN, escaped', () => {
    const c = { ...claim, feeBill: { ...claim.feeBill, billTo: { office: 'NIA <Pune> & Co', address: 'MG Road', gstin: '27AAACI7573H1Z5' } } };
    const html = buildSpotFeeBillHTML(c, profile);
    expect(html).toContain('NIA &lt;Pune&gt; &amp; Co');
    expect(html).toContain('MG Road');
    expect(html).toContain('GSTIN: 27AAACI7573H1Z5');
  });
  it('no GSTIN line when none is set', () => {
    expect(buildSpotFeeBillHTML(claim, profile)).not.toContain('GSTIN:');
  });
});
