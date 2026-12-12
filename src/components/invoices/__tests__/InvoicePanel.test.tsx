// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const m = vi.hoisted(() => ({
  issueInvoice: vi.fn(), cancelInvoice: vi.fn(), setInvoiceDate: vi.fn(), watchClaimInvoices: vi.fn(),
  getRememberedBillTo: vi.fn(), rememberBillTo: vi.fn(), readCounter: vi.fn(), setNextNumber: vi.fn(),
}));
vi.mock('@/lib/invoices/repo', async () => ({
  ...(await vi.importActual<object>('@/lib/invoices/repo')), ...m,
}));
vi.mock('@/lib/numbering/counter', () => ({ readCounter: m.readCounter, setNextNumber: m.setNextNumber }));
const rightsMock = vi.hoisted(() => ({ value: { modules: ['motor', 'engineering', 'fire', 'marine', 'misc', 'invoicing'], canAssignInvoice: true, canCancelInvoice: true, seesEarnings: true } }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => rightsMock.value }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }));

import { InvoicePanel } from '../InvoicePanel';
import { useAuthStore } from '@/stores/auth-store';

const amounts = { taxable: 100, cgst: 9, sgst: 9, igst: 0, total: 118 };
const liveInv = { id: 'i1', number: 'DIS/26-27/834', date: '2026-12-01', status: 'issued', total: 118 };
let container: HTMLDivElement;
let root: Root;

function render(billTo = { office: 'Pune', address: '', gstin: '' }, onBillTo = vi.fn()) {
  act(() => {
    root.render(<InvoicePanel claimId="c1" claimKind="motor" claimLabel="MH01" insurer="NIA" billTo={billTo} onBillTo={onBillTo} amounts={amounts} />);
  });
}
const button = (text: string) => [...container.querySelectorAll('button')].find(b => b.textContent === text) as HTMLButtonElement;
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const click = async (b: HTMLElement) => { await act(async () => { b.click(); }); await flush(); };
function type(el: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const watching = (list: unknown[]) => m.watchClaimInvoices.mockImplementation((_d, _f, _c, cb) => { cb(list); return () => {}; });

beforeEach(() => {
  vi.clearAllMocks();
  rightsMock.value = { modules: ['motor', 'engineering', 'fire', 'marine', 'misc', 'invoicing'], canAssignInvoice: true, canCancelInvoice: true, seesEarnings: true };
  useAuthStore.setState({ activeWorkspaceUid: 'ownerA', user: { email: 'staff@x.com' } as never });
  m.getRememberedBillTo.mockResolvedValue(null);
  m.rememberBillTo.mockResolvedValue(undefined);
  m.issueInvoice.mockResolvedValue({ id: 'n', number: 'DIS/26-27/873' });
  watching([]);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { vi.restoreAllMocks(); act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

describe('InvoicePanel', () => {
  it('first invoice asks for the number and shows the preview', async () => {
    m.readCounter.mockResolvedValue(undefined);
    render();
    await click(button('Assign invoice number'));
    expect(container.textContent).toContain('First invoice number?');
    type(container.querySelector('input[aria-label="Invoice number"]')!, 'DIS/26-27/873');
    expect(container.textContent).toContain('After that: DIS/26-27/874');
    await click(button('Confirm'));
    expect(m.setNextNumber).toHaveBeenCalledWith({}, 'ownerA', 'invoice', 'DIS/26-27/873');
    expect(m.issueInvoice).toHaveBeenCalledTimes(1);
    expect(m.rememberBillTo).toHaveBeenCalled();
  });

  it('no prompt when the counter has a next number', async () => {
    m.readCounter.mockResolvedValue({ next: 'DIS/26-27/900' });
    render();
    await click(button('Assign invoice number'));
    expect(m.issueInvoice).toHaveBeenCalledTimes(1);
  });

  it('asks before a second invoice on the same claim', async () => {
    watching([liveInv]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render();
    await click(button('Assign invoice number'));
    expect(confirm).toHaveBeenCalledWith('This claim already has DIS/26-27/834. Assign another?');
    expect(m.issueInvoice).not.toHaveBeenCalled();
  });

  it('canAssignInvoice false: no Assign button, note shown', () => {
    rightsMock.value = { ...rightsMock.value, canAssignInvoice: false };
    render();
    expect(button('Assign invoice number')).toBeUndefined();
    expect(container.textContent).toContain("You can't assign invoice numbers. Ask the firm owner.");
  });

  it('canCancelInvoice false: no Cancel button on an issued invoice', () => {
    watching([liveInv]);
    rightsMock.value = { ...rightsMock.value, canCancelInvoice: false };
    render();
    expect(container.textContent).toContain('DIS/26-27/834');
    expect(button('Cancel')).toBeUndefined();
  });

  it('without the invoicing module only Invoice To is left', () => {
    watching([liveInv]);
    rightsMock.value = { ...rightsMock.value, modules: ['motor'], canAssignInvoice: false, canCancelInvoice: false };
    render();
    for (const l of ['Office', 'GSTIN', 'Address']) expect(container.querySelector(`[aria-label="${l}"]`), l).not.toBeNull();
    expect(container.querySelector('h2')!.textContent).toBe('Invoice To');
    expect(button('Assign invoice number')).toBeUndefined();
    expect(container.textContent).not.toContain("This claim's invoices");
    expect(container.textContent).not.toContain("You can't assign");
    expect(container.textContent).not.toContain(liveInv.number);
  });

  it('cancel with prompt null does nothing', async () => {
    watching([liveInv]);
    vi.spyOn(window, 'prompt').mockReturnValue(null);
    render();
    await click(button('Cancel'));
    expect(m.cancelInvoice).not.toHaveBeenCalled();
  });

  it('cancel with a reason calls cancelInvoice', async () => {
    watching([liveInv]);
    vi.spyOn(window, 'prompt').mockReturnValue('wrong party');
    render();
    await click(button('Cancel'));
    expect(m.cancelInvoice).toHaveBeenCalledWith({}, 'ownerA', liveInv, 'staff@x.com', 'wrong party');
  });

  it('bad GSTIN shows a note but Assign stays enabled', () => {
    render({ office: 'Pune', address: '', gstin: '27ABC' });
    expect(container.textContent).toContain("This GSTIN doesn't look right");
    expect(button('Assign invoice number').disabled).toBe(false);
  });

  it('duplicate number opens the form with the toast', async () => {
    m.readCounter.mockResolvedValue({ next: 'DIS/26-27/873' });
    m.issueInvoice.mockRejectedValue(Object.assign(new Error('Invoice number DIS/26-27/873 is already used'), { code: 'duplicate-number', number: 'DIS/26-27/873' }));
    render();
    await click(button('Assign invoice number'));
    expect(toastError).toHaveBeenCalledWith('DIS/26-27/873 is already used — enter a later invoice number');
    expect(container.querySelector('input[aria-label="Invoice number"]')).toBeTruthy();
  });

  it('failed watch shows a message', () => {
    m.watchClaimInvoices.mockImplementation((_d, _f, _c, _cb, onErr) => { onErr(new Error('x')); return () => {}; });
    render();
    expect(container.textContent).toContain('Invoices could not be loaded');
  });

  it('remembered Invoice To fills an empty office', async () => {
    m.getRememberedBillTo.mockResolvedValue({ office: 'Remembered', address: '', gstin: '' });
    const onBillTo = vi.fn();
    render({ office: '', address: '', gstin: '' }, onBillTo);
    await flush();
    expect(onBillTo).toHaveBeenCalledWith({ office: 'Remembered', address: '', gstin: '' });
  });

  it('rememberBillTo failing keeps the assign and toasts', async () => {
    m.readCounter.mockResolvedValue({ next: 'x' });
    m.rememberBillTo.mockRejectedValue(new Error('x'));
    render();
    await click(button('Assign invoice number'));
    expect(m.issueInvoice).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith('Invoice assigned, but the Invoice To could not be saved for next time');
  });

  it('denied counter read shows the denied toast', async () => {
    m.readCounter.mockRejectedValue(Object.assign(new Error('x'), { code: 'permission-denied' }));
    render();
    await click(button('Assign invoice number'));
    expect(toastError).toHaveBeenCalledWith('Not allowed to assign the invoice number — check your subscription or team access');
  });

  it('offline: Assign toasts the connection message and does nothing else', async () => {
    vi.stubGlobal('navigator', { ...navigator, onLine: false });
    render();
    await click(button('Assign invoice number'));
    expect(toastError).toHaveBeenCalledWith('Needs a connection to assign the invoice number');
    expect(m.readCounter).not.toHaveBeenCalled();
  });

  it('offline: Confirm toasts and does not set the counter', async () => {
    m.readCounter.mockResolvedValue(undefined);
    render();
    await click(button('Assign invoice number'));
    type(container.querySelector('input[aria-label="Invoice number"]')!, 'DIS/26-27/873');
    vi.stubGlobal('navigator', { ...navigator, onLine: false });
    await click(button('Confirm'));
    expect(toastError).toHaveBeenCalledWith('Needs a connection to assign the invoice number');
    expect(m.setNextNumber).not.toHaveBeenCalled();
  });

  it('double click on Assign issues once', async () => {
    let release!: (v: unknown) => void;
    m.readCounter.mockReturnValue(new Promise(r => { release = r; }));
    render();
    const b = button('Assign invoice number');
    await act(async () => { b.click(); b.click(); });
    await act(async () => { release({ next: 'x' }); });
    await flush();
    expect(m.readCounter).toHaveBeenCalledTimes(1);
    expect(m.issueInvoice).toHaveBeenCalledTimes(1);
  });

  it('double Confirm sets and issues once', async () => {
    m.readCounter.mockResolvedValue(undefined);
    let release!: (v?: unknown) => void;
    m.setNextNumber.mockReturnValue(new Promise(r => { release = r; }));
    render();
    await click(button('Assign invoice number'));
    type(container.querySelector('input[aria-label="Invoice number"]')!, 'DIS/26-27/873');
    const c = button('Confirm');
    await act(async () => { c.click(); c.click(); });
    await act(async () => { release(); });
    await flush();
    expect(m.setNextNumber).toHaveBeenCalledTimes(1);
    expect(m.issueInvoice).toHaveBeenCalledTimes(1);
  });
});
