// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { toast } from 'sonner';
import { useProfileStore } from '@/stores/profile-store';
import { useAuthStore } from '@/stores/auth-store';
import { useUIStore } from '@/stores/ui-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import type { InvoiceDoc } from '@/types/invoice';

const m = vi.hoisted(() => ({
  claim: null as unknown as NonMotorClaim,
  setClaim: vi.fn(),
  live: null as unknown as InvoiceDoc | null,
  order: [] as string[],
  refresh: vi.fn(),
  print: vi.fn(),
  printReport: vi.fn(),
  wordReport: vi.fn(),
  wordFee: vi.fn(),
  dirty: false,
}));
const rightsMock = vi.hoisted(() => ({ value: { modules: ['motor', 'engineering', 'fire', 'marine', 'misc', 'invoicing'], canAssignInvoice: true, canCancelInvoice: true, seesEarnings: true } }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => rightsMock.value }));
const nav = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => nav.params }));
vi.mock('next/link', () => ({ default: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('@/hooks/useNonMotorClaim', () => ({
  useNonMotorClaim: () => ({ claim: m.claim, loading: false, loadError: false, reload: vi.fn(), setClaim: m.setClaim,
    saveState: 'idle', retry: vi.fn(), isDirty: m.dirty, waitingForConnection: false }),
}));
vi.mock('@/hooks/useClaimInvoices', () => ({ useClaimInvoices: () => ({ invoices: [], live: m.live, error: false }) }));
vi.mock('@/lib/invoices/repo', () => ({ refreshInvoiceOnPrint: (...a: unknown[]) => { m.order.push('refresh'); return m.refresh(...a); } }));
vi.mock('@/lib/non-motor/print-fee-bill', () => ({ printFeeBill: (...a: unknown[]) => { m.order.push('print'); m.print(...a); } }));
vi.mock('@/lib/non-motor/print-report', () => ({ printReport: (...a: unknown[]) => m.printReport(...a) }));
vi.mock('@/lib/non-motor/word-download', () => ({
  downloadReportWord: (...a: unknown[]) => m.wordReport(...a),
  downloadFeeBillWord: (...a: unknown[]) => { m.order.push('word'); m.wordFee(...a); },
}));
vi.mock('@/components/invoices/InvoicePanel', () => ({
  useInvoiceAssign: () => ({}),
  AssignControl: () => <i data-testid="assign" />,
  InvoiceList: () => <i data-testid="invoice-list" />,
}));
vi.mock('../FeeBillPage', () => ({
  FeeBillPage: ({ claim, onBillTo, onSaveCharge, assignSlot }: { claim: { billTo?: { office: string; address: string; gstin: string } };
    onBillTo: (b: unknown) => void; onSaveCharge: (c: { label: string; amount: number }) => void; assignSlot?: React.ReactNode }) => (
    <>
      <button data-testid="gstin" onClick={() => onBillTo({ ...claim.billTo, gstin: (window as unknown as { __g: string }).__g })} />
      <button data-testid="office" onClick={() => onBillTo({ ...claim.billTo, office: 'New Office' })} />
      <button data-testid="save" onClick={() => onSaveCharge({ label: (window as unknown as { __l: string }).__l, amount: 500 })} />
      {assignSlot}
    </>
  ),
}));

import { ClaimEditor } from '../ClaimEditor';
import { GIPSA_FALLBACK_SCHEDULE, buildFeeBill } from '@/lib/non-motor/fee-bill';
import { nonMotorInvoiceAmounts } from '@/lib/non-motor/fee-bill';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const byTid = (t: string) => container.querySelector(`[data-testid="${t}"]`)!;
const button = (text: string) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!;
const mount = async () => {
  nav.params = new URLSearchParams('view=fee');
  await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
};

const FIRM = '24AAACI7573H1ZI'; // Gujarat
const SAME = '24AAACI7573H1ZI';
const OTHER = '27AAACI7573H1Z5'; // Maharashtra

beforeEach(() => {
  vi.clearAllMocks();
  rightsMock.value = { modules: ['motor', 'engineering', 'fire', 'marine', 'misc', 'invoicing'], canAssignInvoice: true, canCancelInvoice: true, seesEarnings: true };
  m.order.length = 0;
  m.dirty = false;
  nav.params = new URLSearchParams();
  m.live = null;
  const c = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  m.claim = { ...c, fee: { ...c.fee, gst: 'none' }, billTo: { office: 'O', address: '', gstin: '' } };
  m.refresh.mockResolvedValue(undefined);
  useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, gstNumber: FIRM, isAdmin: true } });
  useAuthStore.setState({ user: { uid: 'u1', email: 'a@b.c' } as never, activeWorkspaceUid: 'firm1' } as never);
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('ClaimEditor invoice wiring', () => {
  it('without seesEarnings, printing prints the report, not the fee bill', async () => {
    await mount();
    rightsMock.value = { ...rightsMock.value, seesEarnings: false };
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
    await click(button('Print'));
    expect(m.printReport).toHaveBeenCalled();
    expect(m.print).not.toHaveBeenCalled();
  });
  it('view=fee without seesEarnings shows the report and prints it', async () => {
    rightsMock.value = { ...rightsMock.value, seesEarnings: false };
    nav.params = new URLSearchParams('view=fee');
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
    expect(container.querySelector('[data-testid="gstin"]')).toBeNull();
    await click(button('Print'));
    expect(m.printReport).toHaveBeenCalled();
  });
  it('has no View button group', async () => {
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
    expect(container.querySelector('[role="group"][aria-label="View"]')).toBeNull();
  });
  it('same-state GSTIN sets CGST+SGST', async () => {
    (window as unknown as { __g: string }).__g = SAME;
    await mount(); await click(byTid('gstin'));
    expect(m.setClaim.mock.calls[0][0].fee.gst).toBe('cgst-sgst');
  });
  it('other-state GSTIN sets IGST', async () => {
    (window as unknown as { __g: string }).__g = OTHER;
    await mount(); await click(byTid('gstin'));
    expect(m.setClaim.mock.calls[0][0].fee.gst).toBe('igst');
  });
  it('bill-to change without a GSTIN change leaves GST alone', async () => {
    await mount(); await click(byTid('office'));
    const next = m.setClaim.mock.calls[0][0] as NonMotorClaim;
    expect(next.fee.gst).toBe('none');
    expect(next.billTo?.office).toBe('New Office');
  });
  it('prints first, then refreshes the invoice record', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    await mount(); await click(button('Print'));
    expect(m.order).toEqual(['print', 'refresh']);
    expect(m.print.mock.calls[0][2]).toBe(m.live);
  });
  it('the invoice amounts follow a figure typed over the sum', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    const claim = { ...(m.claim as unknown as NonMotorClaim), department: 'fire' as const, grossAfterStepId: null, totalOverrides: { assessed: 5000000 } };
    m.claim = claim;
    nav.params = new URLSearchParams('view=fee');
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="fire" backHref="/x" backLabel="Back" />); });
    await click(button('Print'));
    const expected = nonMotorInvoiceAmounts(buildFeeBill('fire', 5000000, claim.fee, GIPSA_FALLBACK_SCHEDULE), 'none');
    expect(m.refresh.mock.calls[0][3]).toEqual(expected);
  });
  it('a failed refresh toasts and the bill was still printed', async () => {
    m.live = { id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
    m.refresh.mockRejectedValue(new Error('x'));
    await mount(); await click(button('Print'));
    expect(m.print).toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Invoice record not updated — printed anyway');
  });
  it('prints without a live invoice and does not refresh', async () => {
    await mount(); await click(button('Print'));
    expect(m.print).toHaveBeenCalled();
    expect(m.refresh).not.toHaveBeenCalled();
  });
});

describe('ClaimEditor fee view controls', () => {
  it('shows the assign control and invoice list with the invoicing right', async () => {
    await mount();
    expect(byTid('assign')).not.toBeNull();
    expect(byTid('invoice-list')).not.toBeNull();
  });
  it('hides them without the invoicing right', async () => {
    rightsMock.value = { ...rightsMock.value, modules: ['marine'] };
    await mount();
    expect(container.querySelector('[data-testid="assign"]')).toBeNull();
    expect(container.querySelector('[data-testid="invoice-list"]')).toBeNull();
  });
  it('remembers a charge by label and updates the amount case-insensitively', async () => {
    useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, savedFeeCharges: [{ label: 'Lab test', amount: 100 }] } });
    (window as unknown as { __l: string }).__l = 'lab TEST';
    await mount(); await click(byTid('save'));
    expect(useProfileStore.getState().profile.savedFeeCharges).toEqual([{ label: 'lab TEST', amount: 500 }]);
    (window as unknown as { __l: string }).__l = 'Courier';
    await click(byTid('save'));
    expect(useProfileStore.getState().profile.savedFeeCharges).toEqual([{ label: 'lab TEST', amount: 500 }, { label: 'Courier', amount: 500 }]);
  });
});

describe('ClaimEditor opened from Invoices', () => {
  it('starts on the fee bill when the link says view=fee', async () => {
    nav.params = new URLSearchParams('claim=c1&view=fee');
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
    expect(container.querySelector('[data-testid="gstin"]')).not.toBeNull();
  });
  it('starts on the report otherwise', async () => {
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
    expect(container.querySelector('[data-testid="gstin"]')).toBeNull();
  });
});

describe('ClaimEditor view and dirty', () => {
  const render = () => act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
  it('follows the URL on re-render', async () => {
    await render();
    expect(container.querySelector('[data-testid="gstin"]')).toBeNull();
    nav.params = new URLSearchParams('view=fee');
    await render();
    expect(container.querySelector('[data-testid="gstin"]')).not.toBeNull();
  });
  it('publishes dirty to the UI store and clears it on unmount', async () => {
    m.dirty = true;
    await render();
    expect(useUIStore.getState().nonMotorDirty).toBe(true);
    await act(async () => { root.unmount(); });
    expect(useUIStore.getState().nonMotorDirty).toBe(false);
    root = createRoot(container);
  });
});

vi.mock('../claim-check/ClaimCheckPage', () => ({ ClaimCheckPage: () => <i data-testid="check-page" /> }));

describe('ClaimEditor check view', () => {
  const render = () => act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
  it('?view=check shows Claim Check for Marine', async () => {
    nav.params = new URLSearchParams('claim=c1&view=check');
    await render();
    expect(byTid('check-page')).not.toBeNull();
  });
  it('?view=check shows the report to a non-admin', async () => {
    useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, isAdmin: false } });
    nav.params = new URLSearchParams('claim=c1&view=check');
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/" backLabel="Back" />); });
    expect(container.querySelector('[data-testid="check-page"]')).toBeNull();
  });
  it('printing from the check view prints the report', async () => {
    nav.params = new URLSearchParams('claim=c1&view=check');
    await render();
    await click(button('Print'));
    expect(m.printReport).toHaveBeenCalled();
    expect(m.print).not.toHaveBeenCalled();
  });
  it('?view=report still shows the report', async () => {
    nav.params = new URLSearchParams('claim=c1&view=report');
    await render();
    expect(container.querySelector('[data-testid="check-page"]')).toBeNull();
  });
  it('another department falls back to the report', async () => {
    nav.params = new URLSearchParams('claim=c1&view=check');
    m.claim = { ...m.claim, department: 'fire' };
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="fire" backHref="/x" backLabel="Back" />); });
    expect(container.querySelector('[data-testid="check-page"]')).toBeNull();
  });
});

describe('ClaimEditor Word download', () => {
  const live = () => ({ id: 'i1', number: 'N/1', date: '2026-10-28', status: 'issued' }) as InvoiceDoc;
  const word = () => button('Word');
  it('says that changes in Word stay in the Word file', async () => {
    await mount();
    expect(container.textContent).toContain('Changes made in Word stay in the Word file.');
  });
  it('on the fee bill, downloads it, then refreshes the invoice record', async () => {
    m.live = live();
    await mount(); await click(word());
    expect(m.order).toEqual(['word', 'refresh']);
    expect(m.wordFee.mock.calls[0][2]).toBe(m.live);
    expect(m.print).not.toHaveBeenCalled();
  });
  it('without seesEarnings, downloads the report and touches no invoice', async () => {
    m.live = live();
    rightsMock.value = { ...rightsMock.value, seesEarnings: false };
    await mount(); await click(word());
    expect(m.wordReport).toHaveBeenCalled();
    expect(m.wordFee).not.toHaveBeenCalled();
    expect(m.refresh).not.toHaveBeenCalled();
  });
  it('from the check view downloads the report', async () => {
    nav.params = new URLSearchParams('claim=c1&view=check');
    await act(async () => { root.render(<ClaimEditor uid="u1" claimId="c1" dept="marine" backHref="/x" backLabel="Back" />); });
    await click(word());
    expect(m.wordReport).toHaveBeenCalled();
  });
  it('a file that cannot be made toasts and leaves the invoice record alone', async () => {
    m.live = live();
    m.wordFee.mockImplementationOnce(() => { throw new Error('x'); });
    await mount(); await click(word());
    expect(toast.error).toHaveBeenCalledWith('Could not make the Word file');
    expect(m.refresh).not.toHaveBeenCalled();
  });
});
