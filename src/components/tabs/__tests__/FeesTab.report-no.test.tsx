// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const m = vi.hoisted(() => ({
  claim: null as any,
  profile: null as any,
  updateClaim: vi.fn(),
  updateSpotDetails: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('@/hooks/useClaimInvoices', () => ({ useClaimInvoices: () => ({ invoices: [], live: null, error: false }) }));
vi.mock('@/lib/invoices/repo', () => ({ setInvoiceDate: vi.fn(), refreshInvoiceOnPrint: vi.fn() }));
vi.mock('@/lib/reports/spot-fee-bill-builder', () => ({
  triggerSpotFeeBillPrint: vi.fn(),
  buildSpotFeeBillHTML: () => '<html></html>',
  motorInvoiceAmounts: () => ({ taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 }),
}));
vi.mock('@/components/shared/ReportPreviewPanel', () => ({ ReportPreviewPanel: () => null }));
vi.mock('@/components/invoices/InvoicePanel', () => ({ InvoicePanel: () => null }));
vi.mock('@/stores/claim-store', () => ({
  useClaimStore: () => ({ currentClaim: m.claim, updateFeeBill: vi.fn(), updateClaim: m.updateClaim, updateSpotDetails: m.updateSpotDetails }),
}));
vi.mock('@/stores/profile-store', () => ({ useProfileStore: () => ({ profile: m.profile }) }));

import { FeesTab } from '../FeesTab';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let container: HTMLDivElement;
let root: Root;
const mount = async (claim: object = {}, profile: object = {}) => {
  m.claim = {
    id: 'c1', surveyType: 'final', reportNo: '',
    vehicle: { registrationNumber: 'MH00XX0000' }, accident: {}, assessmentRows: [], policy: { insurerName: 'Test Insurer', idv: '' },
    feeBill: { professionalFee: 0, riFee: 0, postalCharges: 0, haltageCharges: 0, includeGST: false, photosCount: 0, photoRate: 0 }, ...claim,
  };
  m.profile = { name: 'S', feeSchedule: null, ...profile };
  await act(async () => { root.render(<FeesTab />); });
};
const box = () => container.querySelector('#fees-report-no') as HTMLInputElement;
const label = () => container.querySelector('label[for="fees-report-no"]')!.textContent;
const type = async (v: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box(), v);
    box().dispatchEvent(new Event('input', { bubbles: true }));
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('FeesTab report number box', () => {
  it('shows the claim number and writes typing to the claim only', async () => {
    await mount({ reportNo: 'T/1' });
    expect(box().value).toBe('T/1');
    await type('T/2');
    expect(m.updateClaim).toHaveBeenCalledWith({ reportNo: 'T/2' });
    expect(m.updateSpotDetails).not.toHaveBeenCalled();
  });
  it('a spot claim also writes spotDetails.reportNo', async () => {
    await mount({ surveyType: 'spot' });
    await type('S/1');
    expect(m.updateClaim).toHaveBeenCalledWith({ reportNo: 'S/1' });
    expect(m.updateSpotDetails).toHaveBeenCalledWith({ reportNo: 'S/1' });
  });
  it('clearing writes an empty string to both', async () => {
    await mount({ surveyType: 'spot', reportNo: 'S/1' });
    await type('');
    expect(m.updateClaim).toHaveBeenCalledWith({ reportNo: '' });
    expect(m.updateSpotDetails).toHaveBeenCalledWith({ reportNo: '' });
  });
  it('is labelled Report / Invoice No. without a separate invoice series', async () => {
    await mount();
    expect(label()).toBe('Report / Invoice No.');
  });
  it('is labelled Report No. with a separate invoice series', async () => {
    await mount({}, { useInvoiceSeries: true });
    expect(label()).toBe('Report No.');
  });
});
