// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import { ReportPage } from '../ReportPage';
import { useNonMotorClaim } from '@/hooks/useNonMotorClaim';

vi.mock('@/lib/non-motor/repo', () => ({
  getNonMotorClaim: vi.fn(),
  saveNonMotorClaim: vi.fn(),
}));
import { getNonMotorClaim, saveNonMotorClaim } from '@/lib/non-motor/repo';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let current: NonMotorClaim;

const base = (): NonMotorClaim => ({
  ...newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 }),
  // Automotive figures: 2,00,000 assessed + 10% = 2,20,000
  chain: newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 })
    .chain.map((s) => (s.id === 'bov' && s.kind === 'add-pct' ? { ...s, pct: 10 } : s)),
  lineItems: [{
    id: 'l1', particulars: 'Parts', uom: 'nos', claimedQty: 1, claimedRate: 250000, claimedAmount: null,
    assessedQty: 1, assessedRate: 200000, assessedAmount: null, remarks: '',
  }],
});

function Harness({ initial, mode = 'edit' }: { initial: NonMotorClaim; mode?: 'edit' | 'print' }) {
  const [claim, setClaim] = useState(initial);
  current = claim;
  return <ReportPage claim={claim} profile={useProfileStore.getState().profile} mode={mode} onChange={setClaim} />;
}

const mount = async (claim: NonMotorClaim, mode: 'edit' | 'print' = 'edit') => {
  await act(async () => { root.render(<Harness initial={claim} mode={mode} />); });
};
const byLabel = (label: string) => container.querySelector(`[aria-label="${label}"]`) as HTMLInputElement | HTMLSelectElement;
const setValue = async (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
};
const net = () => container.querySelector('[data-testid="net-row"]') as HTMLElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); vi.clearAllMocks(); });

describe('ReportPage edit mode', () => {
  it('prints a figure the surveyor typed over the sum', async () => {
    await mount({ ...base(), totalOverrides: { net: 123456 } }, 'print');
    expect(net().textContent).toContain('1,23,456');
  });

  it('renders 23 locked header labels and 16 section titles in template order', async () => {
    const claim = base();
    await mount(claim);
    const lockedLabels = claim.header.filter((f) => f.locked).map((f) => f.label);
    expect(lockedLabels).toHaveLength(23);
    const rowHeads = Array.from(container.querySelectorAll('th[scope="row"]')).map((t) => t.textContent);
    expect(rowHeads.slice(0, 23)).toEqual(lockedLabels);
    const titles = Array.from(container.querySelectorAll('input[aria-label="Section title"]')).map((i) => (i as HTMLInputElement).value);
    expect(titles).toEqual(claim.sections.map((s) => s.title));
    expect(titles).toHaveLength(16);
  });

  it('flat excess updates the net row', async () => {
    await mount(base());
    expect(net().textContent).toContain('2,20,000');
    await setValue(byLabel('Flat amount for Less: Excess'), '36703');
    expect(net().textContent).toContain('1,83,297');
  });

  it('moving the marker changes the Gross Assessed Loss figure', async () => {
    await mount(base());
    const gross = () => Array.from(container.querySelectorAll('tr')).find((r) => r.textContent?.includes('Gross Assessed Loss'))!.textContent!;
    expect(gross()).toContain('2,20,000');
    await setValue(byLabel('Gross Assessed Loss position'), '');
    expect(gross()).toContain('2,00,000');
  });

  it('marks a negative net', async () => {
    await mount(base());
    expect(net().getAttribute('data-negative')).toBeNull();
    await setValue(byLabel('Flat amount for Less: Excess'), '999999');
    expect(net().getAttribute('data-negative')).toBe('true');
  });

  it('shows Reason needed for an empty deduction reason', async () => {
    await mount(base());
    expect(container.textContent).toContain('Reason needed');
    await setValue(byLabel('Reason for Less: Salvage'), 'Scrap value');
    await setValue(byLabel('Reason for Less: Excess'), 'Policy excess');
    expect(container.textContent).not.toContain('Reason needed');
  });

  it('Sum Insured header also sets claim.sumInsured', async () => {
    await mount(base());
    await setValue(byLabel('Sum Insured'), '5,00,000');
    expect(current.sumInsured).toBe(500000);
  });

  it('Insured and Insurers header rows also set the claim names', async () => {
    await mount(base());
    await setValue(byLabel('Insured'), 'Zed Exports');
    await setValue(byLabel('Insurers'), 'UIIC');
    expect(current.insuredName).toBe('Zed Exports');
    expect(current.insurerName).toBe('UIIC');
  });

  it('withdrawn hides money sections', async () => {
    await mount({ ...base(), ending: 'withdrawn' });
    expect(container.textContent).not.toContain('Assessment of Loss');
    const titles = Array.from(container.querySelectorAll('input[aria-label="Section title"]')).map((i) => (i as HTMLInputElement).value);
    expect(titles).not.toContain('Salvage');
    expect(titles).toContain('Enclosures');
  });
});

describe('ReportPage numbers and layout', () => {
  it('prints fractional qty and rate unrounded', async () => {
    const c = base();
    c.lineItems[0] = { ...c.lineItems[0], assessedQty: 0.5, assessedRate: 12.75 };
    await mount(c, 'print');
    const cells = Array.from(container.querySelectorAll('tbody tr')).find((r) => r.textContent?.includes('Parts'))!.textContent!;
    expect(cells).toContain('0.5');
    expect(cells).toContain('12.75');
  });

  it.each(['edit', 'print'] as const)('gross amount sits in the same column as net (%s)', async (mode) => {
    await mount(base(), mode);
    const gross = Array.from(container.querySelectorAll('tr')).find((r) => r.textContent?.includes('Gross Assessed Loss'))!;
    const idx = (tr: Element) => Array.from(tr.children).findIndex((td) => /\d/.test(td.textContent ?? ''));
    expect(idx(gross)).toBe(idx(net()));
    expect(gross.children.length).toBe(net().children.length);
  });
});

describe('ReportPage print mode', () => {
  it('has no inputs, textareas, selects, buttons or svg', async () => {
    await mount(base(), 'print');
    for (const sel of ['input', 'textarea', 'select', 'button', 'svg']) {
      expect(container.querySelector(sel), sel).toBeNull();
    }
    expect(container.textContent).toContain('Final Survey Report');
    expect(container.textContent).toContain('2,20,000');
  });
});

describe('ReportPage print mode dates', () => {
  it('prints the report date as DD.MM.YYYY', async () => {
    await mount({ ...base(), reportDate: '2026-11-22' }, 'print');
    expect(container.textContent).toContain('22.11.2026');
  });
});

describe('useNonMotorClaim', () => {
  it('is dirty and blocks unload until saved', async () => {
    vi.useFakeTimers();
    vi.mocked(getNonMotorClaim).mockResolvedValue(base());
    vi.mocked(saveNonMotorClaim).mockResolvedValue({ ...base(), updatedAt: 5 });
    let api!: ReturnType<typeof useNonMotorClaim>;
    function Probe() { api = useNonMotorClaim('u1', 'c1'); return null; }
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    const unload = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
    expect(api.isDirty).toBe(false);
    expect(unload()).toBe(false);
    act(() => { api.setClaim({ ...api.claim!, insuredName: 'One' }); });
    expect(api.isDirty).toBe(true);
    expect(unload()).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(api.isDirty).toBe(false);
    expect(unload()).toBe(false);
  });

  it('reports waiting for connection when a save hangs past 10 s', async () => {
    vi.useFakeTimers();
    vi.mocked(getNonMotorClaim).mockResolvedValue(base());
    vi.mocked(saveNonMotorClaim).mockReturnValue(new Promise(() => {})); // offline setDoc never settles
    let api!: ReturnType<typeof useNonMotorClaim>;
    function Probe() { api = useNonMotorClaim('u1', 'c1'); return null; }
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    act(() => { api.setClaim({ ...api.claim!, insuredName: 'One' }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(api.waitingForConnection).toBe(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(api.waitingForConnection).toBe(true);
    expect(api.isDirty).toBe(true);
  });

  it('load failure is retryable and distinct from not found', async () => {
    vi.mocked(getNonMotorClaim).mockRejectedValueOnce(new Error('net')).mockResolvedValueOnce(base());
    let api!: ReturnType<typeof useNonMotorClaim>;
    function Probe() { api = useNonMotorClaim('u1', 'c1'); return null; }
    await act(async () => { root.render(<Probe />); });
    expect(api.loadError).toBeTruthy();
    expect(api.claim).toBeNull();
    await act(async () => { api.reload(); });
    expect(getNonMotorClaim).toHaveBeenCalledTimes(2);
    expect(api.loadError).toBeNull();
    expect(api.claim?.insuredName).toBe('Acme');
  });

  it('is not saved until the debounced save resolves', async () => {
    vi.useFakeTimers();
    vi.mocked(getNonMotorClaim).mockResolvedValue(base());
    vi.mocked(saveNonMotorClaim).mockResolvedValue({ ...base(), updatedAt: 5 });
    let api!: ReturnType<typeof useNonMotorClaim>;
    function Probe() { api = useNonMotorClaim('u1', 'c1'); return null; }
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    act(() => { api.setClaim({ ...api.claim!, insuredName: 'One' }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(api.saveState).toBe('saved');
    act(() => { api.setClaim({ ...api.claim!, insuredName: 'Two' }); });
    expect(api.saveState).not.toBe('saved');
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(api.saveState).toBe('saved');
  });

  it('keeps local edits on save failure and retries', async () => {
    vi.useFakeTimers();
    vi.mocked(getNonMotorClaim).mockResolvedValue(base());
    vi.mocked(saveNonMotorClaim).mockRejectedValueOnce(new Error('offline'));
    let api!: ReturnType<typeof useNonMotorClaim>;
    function Probe() { api = useNonMotorClaim('u1', 'c1'); return null; }
    await act(async () => { root.render(<Probe />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(api.claim?.insuredName).toBe('Acme');

    act(() => { api.setClaim({ ...api.claim!, insuredName: 'Edited' }); });
    expect(saveNonMotorClaim).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(saveNonMotorClaim).toHaveBeenCalledTimes(1);
    expect(api.saveState).toBe('error');
    expect(api.claim?.insuredName).toBe('Edited');

    vi.mocked(saveNonMotorClaim).mockResolvedValueOnce({ ...api.claim!, updatedAt: 99 });
    await act(async () => { api.retry(); });
    expect(saveNonMotorClaim).toHaveBeenCalledTimes(2);
    expect(api.saveState).toBe('saved');
    expect(api.claim?.insuredName).toBe('Edited');
    expect(api.claim?.updatedAt).toBe(99);
  });
});
