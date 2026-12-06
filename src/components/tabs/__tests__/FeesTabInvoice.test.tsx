// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth-store';
import type { InvoiceDoc } from '@/types/invoice';

const m = vi.hoisted(() => ({
  live: null as unknown as InvoiceDoc | null,
  order: [] as string[],
  refresh: vi.fn(),
  print: vi.fn(),
  updateFeeBill: vi.fn(),
  setDate: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('@/hooks/useClaimInvoices', () => ({ useClaimInvoices: () => ({ invoices: [], live: m.live, error: false }) }));
vi.mock('@/lib/invoices/repo', () => ({ setInvoiceDate: (...a: unknown[]) => m.setDate(...a), refreshInvoiceOnPrint: (...a: unknown[]) => { m.order.push('refresh'); return m.refresh(...a); } }));
vi.mock('@/lib/reports/spot-fee-bill-builder', () => ({
  triggerSpotFeeBillPrint: (...a: unknown[]) => { m.order.push('print'); m.print(...a); },
  buildSpotFeeBillHTML: () => '<html></html>',
  motorInvoiceAmounts: () => ({ taxable: 2500, cgst: 0, sgst: 0, igst: 0, total: 2500 }),
}));
vi.mock('@/components/shared/ReportPreviewPanel', () => ({ ReportPreviewPanel: () => null }));
vi.mock('@/components/invoices/InvoicePanel', () => ({
  InvoicePanel: ({ billTo, onBillTo }: { billTo: object; onBillTo: (b: unknown) => void }) => (
    <button data-testid="office" onClick={() => onBillTo({ ...billTo, office: 'New Office' })} />
  ),
}));
const claim: any = {
  id: 'c1', vehicle: { registrationNumber: 'MH12AB1234', dateOfRegistration: '2020-01-01', yearOfManufacture: '2020' },
  accident: { dateAndTime: '2024-01-01' }, assessmentRows: [], depreciationType: 'regular', policy: { insurerName: 'NIA', idv: '500000' },
  feeBill: { professionalFee: 2500, riFee: 0, distanceKm: 0, ratePerKm: 0, tollCharges: 0, photosCount: 0, photoRate: 0, postalCharges: 0, haltageCharges: 0, includeGST: false },
};
vi.mock('@/stores/claim-store', () => ({ useClaimStore: () => ({ currentClaim: claim, updateFeeBill: m.updateFeeBill }) }));
vi.mock('@/stores/profile-store', () => ({ useProfileStore: () => ({ profile: { name: 'S', feeSchedule: null } }) }));

import { FeesTab } from '../FeesTab';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let container: HTMLDivElement;
let root: Root;
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const printBtn = () => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('PRINT PDF'))!;
const setDateTo = async (v: string) => {
  const el = container.querySelector('input[type="date"]') as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const mount = async () => { await act(async () => { root.render(<FeesTab />); }); };

beforeEach(() => {
  vi.clearAllMocks();
  m.order.length = 0;
  m.live = null;
  m.refresh.mockResolvedValue(undefined);
  m.setDate.mockResolvedValue(undefined);
  useAuthStore.setState({ user: { uid: 'u1', email: 'a@b.c' } as never, activeWorkspaceUid: 'firm1' } as never);
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('FeesTab invoice wiring', () => {
  it('prints first, then refreshes the invoice record', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    await mount(); await click(printBtn());
    expect(m.order).toEqual(['print', 'refresh']);
    expect(m.print.mock.calls[0][2]).toBe(m.live);
  });
  it('a failed refresh toasts and the bill was still printed', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    m.refresh.mockRejectedValue(new Error('x'));
    await mount(); await click(printBtn());
    expect(m.print).toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Invoice record not updated — printed anyway');
  });
  it('prints without a live invoice and does not refresh', async () => {
    await mount(); await click(printBtn());
    expect(m.print).toHaveBeenCalled();
    expect(m.refresh).not.toHaveBeenCalled();
  });
  it('with a live invoice the Bill Date shows the invoice date and edits the invoice', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    await mount();
    expect((container.querySelector('input[type="date"]') as HTMLInputElement).value).toBe('2026-10-28');
    expect(container.textContent).toContain('This is the invoice date.');
    await setDateTo('2026-11-02');
    expect(m.setDate).toHaveBeenCalledWith({}, 'firm1', m.live, '2026-11-02', 'a@b.c');
    expect(m.updateFeeBill).not.toHaveBeenCalled();
  });
  it('a failed invoice date change toasts', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    m.setDate.mockRejectedValue(new Error('x'));
    await mount(); await setDateTo('2026-11-02');
    expect(toast.error).toHaveBeenCalledWith('Could not change the invoice date');
  });
  it('without a live invoice the Bill Date edits the fee bill', async () => {
    await mount();
    expect(container.textContent).not.toContain('This is the invoice date.');
    await setDateTo('2026-11-02');
    expect(m.updateFeeBill).toHaveBeenCalledWith({ billDate: '2026-11-02' });
    expect(m.setDate).not.toHaveBeenCalled();
  });
  it('bill-to change is written into the feeBill', async () => {
    await mount(); await click(container.querySelector('[data-testid="office"]')!);
    expect(m.updateFeeBill).toHaveBeenCalledWith({ billTo: { office: 'New Office', address: '', gstin: '' } });
  });
});
