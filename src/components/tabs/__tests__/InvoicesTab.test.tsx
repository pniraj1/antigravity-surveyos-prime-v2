// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useAuthStore } from '@/stores/auth-store';
import type { InvoiceDoc } from '@/types/invoice';
import type { Place } from '@/lib/navigation/places';

const m = vi.hoisted(() => ({ watch: vi.fn(), download: vi.fn(), push: vi.fn(), getNm: vi.fn(), listNm: vi.fn(), openClaim: vi.fn(), toastErr: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock('@/lib/non-motor/repo', () => ({ getNonMotorClaim: (...a: unknown[]) => m.getNm(...a), listNonMotorClaims: (...a: unknown[]) => m.listNm(...a) }));
vi.mock('@/lib/claims/open-claim', () => ({ openClaim: (...a: unknown[]) => m.openClaim(...a) }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('@/lib/invoices/repo', () => ({ watchInvoicesInRange: (...a: unknown[]) => m.watch(...a) }));
vi.mock('@/lib/invoices/register-xlsx', async (orig) => ({ ...(await orig<object>()), downloadInvoiceRegister: (...a: unknown[]) => m.download(...a) }));
const rights = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules }) }));
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => m.toastErr(...a) } }));

import { InvoicesTab } from '../InvoicesTab';

const mk = (number: string, date: string, total: number, status: 'issued' | 'cancelled'): InvoiceDoc => ({
  id: number, number, numberKey: number, date, claimId: 'c', claimKind: 'nonMotor', claimLabel: 'L', insurer: 'ICICI',
  billTo: { office: 'o', address: 'a', gstin: '27AAACI7904G1ZN' }, taxable: total, cgst: 0, sgst: 0, igst: 0, total, status, issuedBy: 'e', history: [],
});
const inv834 = mk('DIS/26-27/834', '2026-10-30', 32635, 'issued');
const inv835 = mk('DIS/26-27/835', '2026-10-31', 1000, 'cancelled');
const inv9 = mk('DIS/26-27/9', '2026-11-02', 500, 'issued');

let root: Root; let el: HTMLElement;
const render = async (place?: Place) => { await act(async () => { root.render(<InvoicesTab place={place} />); }); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-05T06:00:00Z'));
  rights.modules = ['motor', 'marine'];
  m.watch.mockReset(); m.download.mockReset(); m.push.mockReset(); m.getNm.mockReset(); m.listNm.mockReset(); m.openClaim.mockReset(); m.toastErr.mockReset(); m.download.mockResolvedValue(undefined);
  m.watch.mockImplementation((_d, _u, _f, _t, cb) => { cb([inv835, inv9, inv834]); return () => {}; });
  useAuthStore.setState({ activeWorkspaceUid: 'firm1' } as never);
  el = document.createElement('div'); document.body.appendChild(el); root = createRoot(el);
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });

const select = async (id: string, value: string) => {
  const s = el.querySelector(`[data-testid="${id}"]`) as HTMLSelectElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(s, value);
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

describe('InvoicesTab', () => {
  it('totals leave cancelled out and strike them through', async () => {
    await render();
    expect(el.querySelector('[data-testid="total-total"]')!.textContent).toContain('33,135');
    const row = [...el.querySelectorAll('tr')].find((r) => r.textContent!.includes('DIS/26-27/835'))!;
    expect(row.className).toContain('line-through');
  });
  it('sorts by number, numeric-aware', async () => {
    await render();
    const nums = [...el.querySelectorAll('tbody tr')].map((r) => r.querySelector('td')!.textContent);
    expect(nums).toEqual(['DIS/26-27/9', 'DIS/26-27/834', 'DIS/26-27/835']);
  });
  it('month filter', async () => {
    await render();
    await select('month-select', '10');
    expect(el.textContent).toContain('DIS/26-27/834');
    expect(el.textContent).not.toContain('DIS/26-27/9');
  });
  it('status filter', async () => {
    await render();
    await select('status-select', 'cancelled');
    expect(el.textContent).not.toContain('DIS/26-27/834');
    expect(el.textContent).toContain('DIS/26-27/835');
  });
  it('shows a message when signed out', async () => {
    useAuthStore.setState({ activeWorkspaceUid: null } as never);
    await render();
    expect(el.textContent).toContain('Sign in');
  });
  it('load failure shows Retry that re-subscribes', async () => {
    m.watch.mockImplementation((_d, _u, _f, _t, _cb, onErr) => { onErr(new Error('x')); return () => {}; });
    await render();
    expect(el.textContent).toContain('Invoices could not be loaded');
    const calls = m.watch.mock.calls.length;
    await act(async () => { (el.querySelector('[data-testid="retry"]') as HTMLElement).click(); });
    expect(m.watch.mock.calls.length).toBeGreaterThan(calls);
  });
  it('Download Excel is disabled while loading', async () => {
    m.watch.mockImplementation(() => () => {});
    await render();
    expect((el.querySelector('[data-testid="download"]') as HTMLButtonElement).disabled).toBe(true);
  });
  it('Download Excel passes the visible rows and FY label', async () => {
    await render();
    await act(async () => { (el.querySelector('[data-testid="download"]') as HTMLElement).click(); });
    expect(m.download).toHaveBeenCalledWith(expect.any(Array), '2026-27');
    expect(m.download.mock.calls[0][0]).toHaveLength(3);
  });
  const openBtn = (num: string) => el.querySelector(`[data-testid="open-${num}"]`) as HTMLButtonElement;
  it('clicking a non-motor invoice opens its claim on the fee bill', async () => {
    m.getNm.mockResolvedValue({ id: 'c', department: 'marine' });
    await render();
    await act(async () => { openBtn('DIS/26-27/834').click(); });
    expect(m.getNm).toHaveBeenCalledWith('firm1', 'c');
    expect(m.push).toHaveBeenCalledWith('/w/marine/?claim=c&view=fee');
  });
  it('clicking a motor invoice opens the claim on Fee bill', async () => {
    m.watch.mockImplementation((_d, _u, _f, _t, cb) => { cb([{ ...inv834, claimKind: 'motor', claimId: 'mc' }]); return () => {}; });
    await render();
    await act(async () => { openBtn('DIS/26-27/834').click(); });
    expect(m.openClaim).toHaveBeenCalledWith('mc', 'fees');
  });
  it('a missing non-motor claim says so instead of doing nothing', async () => {
    m.getNm.mockResolvedValue(null);
    await render();
    await act(async () => { openBtn('DIS/26-27/834').click(); });
    expect(m.push).not.toHaveBeenCalled();
    expect(m.toastErr).toHaveBeenCalledWith('This claim was not found.');
  });
  it('a failed lookup shows an error', async () => {
    m.getNm.mockRejectedValue(new Error('offline'));
    await render();
    await act(async () => { openBtn('DIS/26-27/834').click(); });
    expect(m.toastErr).toHaveBeenCalledWith('Could not open this claim.');
  });
});

describe('InvoicesTab place', () => {
  const M1 = { ...mk('M1', '2026-10-01', 1, 'issued'), claimKind: 'motor' as const, claimId: 'mc1' };
  const N1 = { ...mk('N1', '2026-10-02', 1, 'issued'), claimId: 'nm-marine' };
  const N2 = { ...mk('N2', '2026-10-03', 1, 'issued'), claimId: 'nm-fire' };
  const nums = () => [...el.querySelectorAll('tbody tr')].map((r) => r.querySelector('td')!.textContent);
  beforeEach(() => { m.watch.mockImplementation((_d, _u, _f, _t, cb) => { cb([M1, N1, N2]); return () => {}; }); });

  it('place all lists every invoice', async () => {
    await render('all');
    expect(nums()).toEqual(['M1', 'N1', 'N2']);
    expect(el.querySelector('h1')!.textContent).toBe('Invoices');
  });
  it('place all hides motor invoices from a person without the Motor module', async () => {
    rights.modules = ['marine', 'fire'];
    await render('all');
    expect(nums()).toEqual(['N1', 'N2']);
  });
  it('place motor lists motor invoices only', async () => {
    await render('motor');
    expect(nums()).toEqual(['M1']);
    expect(el.querySelector('h1')!.textContent).toBe('Motor invoices');
  });
  it("place marine lists that department's invoices", async () => {
    m.listNm.mockResolvedValue([{ id: 'nm-marine' }]);
    await render('marine');
    expect(nums()).toEqual(['N1']);
    expect(el.querySelector('h1')!.textContent).toBe('Marine invoices');
    expect(m.listNm).toHaveBeenCalledWith('firm1', 'marine');
  });
  it('department claims failing shows a retry', async () => {
    m.listNm.mockRejectedValue(new Error('x'));
    await render('marine');
    expect(el.textContent).toContain('Could not load Marine claims.');
    const calls = m.listNm.mock.calls.length;
    await act(async () => { (el.querySelector('[data-testid="retry-claims"]') as HTMLElement).click(); });
    expect(m.listNm.mock.calls.length).toBeGreaterThan(calls);
  });
  it('department claims loading shows no rows yet', async () => {
    m.listNm.mockReturnValue(new Promise(() => {}));
    await render('marine');
    expect(el.querySelectorAll('tbody tr')).toHaveLength(0);
    expect(el.textContent).toContain('Loading');
  });
  it('register uses filtered rows', async () => {
    m.listNm.mockResolvedValue([{ id: 'nm-marine' }]);
    await render('marine');
    await act(async () => { (el.querySelector('[data-testid="download"]') as HTMLElement).click(); });
    expect(m.download.mock.calls[0][0]).toEqual([N1]);
  });
});