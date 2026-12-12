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
const row = (text: string) => Array.from(container.querySelectorAll('tr')).find((r) => r.textContent?.includes(text)) as HTMLElement;
/** What a row shows: its text, plus the typed or calculated figure of any box in it. */
const shown = (el: Element) =>
  `${el.textContent} ${Array.from(el.querySelectorAll('input')).map((i) => i.value || i.placeholder).join(' ')}`;
const calcButton = (label: string) =>
  container.querySelector(`button[aria-label^="use calculated "][aria-label$=" for ${label}"]`) as HTMLButtonElement | null;
const click = async (el: Element) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const hasUndefined = (v: unknown): boolean =>
  v === undefined || (typeof v === 'object' && v !== null && Object.values(v).some(hasUndefined));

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
    expect(shown(net())).toContain('2,20,000');
    await setValue(byLabel('Flat amount for Less: Excess'), '36703');
    expect(shown(net())).toContain('1,83,297');
  });

  it('moving the marker changes the Gross Assessed Loss figure', async () => {
    await mount(base());
    const gross = () => Array.from(container.querySelectorAll('tr')).find((r) => r.textContent?.includes('Gross Assessed Loss'))!;
    expect(shown(gross())).toContain('2,20,000');
    await setValue(byLabel('Gross Assessed Loss position'), '');
    expect(shown(gross())).toContain('2,00,000');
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
    const idx = (tr: Element) => Array.from(tr.children).findIndex((td) => /\d/.test(shown(td)));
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

describe('ReportPage typed figures', () => {
  const STEP = 'Figure for Add: basis of valuation loading';

  it('a figure typed on the 10% step changes Gross and Net, and can be taken back', async () => {
    await mount(base());
    expect(calcButton(STEP)).toBeNull();
    await setValue(byLabel(STEP), '10000');
    expect(shown(row('Gross Assessed Loss'))).toContain('2,10,000');
    expect(shown(net())).toContain('2,10,000');
    expect(byLabel(STEP).closest('tr')!.textContent).toContain('\u2022');
    expect(calcButton(STEP)!.textContent).toBe('use calculated 20,000');
    await click(calcButton(STEP)!);
    expect(calcButton(STEP)).toBeNull();
    expect(byLabel(STEP).closest('tr')!.textContent).not.toContain('\u2022');
    expect(shown(net())).toContain('2,20,000');
    expect(hasUndefined(current)).toBe(false);
  });

  it('prints a typed step without its percentage, and no marks', async () => {
    const c = base();
    const chain = c.chain.map((s) => (s.id === 'bov' ? { ...s, override: 10000 } : s));
    await mount({ ...c, chain, totalOverrides: { claimed: 1000, net: 5 } }, 'print');
    expect(container.textContent).toContain('Add: basis of valuation loading');
    expect(container.textContent).not.toContain('@ 10%');
    expect(container.textContent).toContain('10,000');
    expect(container.textContent).not.toContain('\u2022');
    expect(container.textContent).not.toContain('use calculated');
    expect(container.querySelector('button')).toBeNull();
  });

  it('the items assessed total is the one box and feeds the money table', async () => {
    await mount(base());
    await setValue(byLabel('Assessed total'), '100000');
    const moneyRow = row('Total of line items (assessed)');
    expect(moneyRow.textContent).toContain('1,00,000');
    expect(moneyRow.querySelector('input')).toBeNull();
    expect(shown(net())).toContain('1,10,000');
    expect(calcButton('Assessed total')!.textContent).toBe('use calculated 2,00,000');
    await setValue(byLabel('Claimed total'), '300000');
    expect(current.totalOverrides).toEqual({ assessed: 100000, claimed: 300000 });
  });

  it('marks a typed line amount', async () => {
    await mount(base());
    await setValue(byLabel('Assessed amount 1'), '150000');
    expect(calcButton('Assessed amount 1')!.textContent).toBe('use calculated 2,00,000');
    await click(calcButton('Assessed amount 1')!);
    expect(current.lineItems[0].assessedAmount).toBeNull();
  });

  it('keeps the mark when the typed figure equals the calculated one', async () => {
    await mount(base());
    await setValue(byLabel('Net Assessed Loss'), '220000');
    expect(calcButton('Net Assessed Loss')).not.toBeNull();
  });

  it.each(['-', 'abc', '12abc', '.'])('does not commit "%s" into a typed figure', async (bad) => {
    await mount({ ...base(), totalOverrides: { net: 500 } });
    await setValue(byLabel('Net Assessed Loss'), bad);
    expect(current.totalOverrides).toEqual({ net: 500 });
    await setValue(byLabel('Assessed amount 1'), bad);
    expect(current.lineItems[0].assessedAmount).toBeNull();
  });

  it('reads a figure written with commas, and drops the sign on a step', async () => {
    await mount(base());
    await setValue(byLabel('Figure for Less: Salvage'), '-1,000');
    expect(current.chain.find((s) => s.label === 'Less: Salvage')!.override).toBe(1000);
    expect(shown(net())).toContain('2,19,000');
  });

  it('has no Gross box with no gross step', async () => {
    await mount({ ...base(), grossAfterStepId: null });
    expect(row('Gross Assessed Loss').querySelector('input')).toBeNull();
    expect(row('Gross Assessed Loss').textContent).toContain('2,00,000');
  });

  it.each([
    ['removing the gross step', () => click(byLabel('Remove Add: basis of valuation loading'))],
    ['choosing the total of line items', () => setValue(byLabel('Gross Assessed Loss position'), '')],
    ['choosing another step', () => setValue(byLabel('Gross Assessed Loss position'), current.chain[1].id)],
    ['moving the gross step', () => click(byLabel('Move Add: basis of valuation loading down'))],
    ['moving a step past it', () => click(byLabel('Move Less: Salvage up'))],
  ])('clears a typed Gross on %s', async (_name, act_) => {
    await mount({ ...base(), totalOverrides: { gross: 999, net: 5 } });
    await act_();
    expect(current.totalOverrides).toEqual({ gross: null, net: 5 });
  });

  it('does not add totalOverrides to a claim when the chain changes', async () => {
    await mount(base());
    await click(byLabel('Remove Add: basis of valuation loading'));
    expect('totalOverrides' in current).toBe(false);
    expect(hasUndefined(current)).toBe(false);
  });

  it('clearing every typed figure leaves no undefined in the claim', async () => {
    await mount(base());
    const labels = ['Claimed total', 'Assessed total', 'Gross Assessed Loss', 'Net Assessed Loss', STEP, 'Claimed amount 1'];
    for (const label of labels) {
      await setValue(byLabel(label), '7');
      await setValue(byLabel(label), '');
      expect(calcButton(label), label).toBeNull();
    }
    expect(hasUndefined(current)).toBe(false);
  });
});

describe('ReportPage typed figures: pasted and refused input', () => {
  const blur = async (el: Element) => { await act(async () => { el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }); };
  const netBox = () => byLabel('Net Assessed Loss') as HTMLInputElement;

  it.each(['1,00,000/-', 'Rs. 1,00,000', 'INR 1,00,000', '₹1,00,000/-', ' 100000 '])('reads "%s" as money', async (text) => {
    await mount({ ...base(), totalOverrides: { net: 50000 } });
    await setValue(netBox(), text);
    expect(current.totalOverrides).toEqual({ net: 100000 });
    expect(netBox().getAttribute('aria-invalid')).toBeNull();
  });

  it('keeps refused input on screen and marked after leaving the box', async () => {
    await mount({ ...base(), totalOverrides: { net: 50000 } });
    await setValue(netBox(), '1 lakh');
    await blur(netBox());
    expect(netBox().value).toBe('1 lakh');
    expect(netBox().getAttribute('aria-invalid')).toBe('true');
    expect(netBox().className).toContain('border-[var(--color-status-danger)]');
    expect(current.totalOverrides).toEqual({ net: 50000 });
  });

  it('"use calculated" clears the refused input', async () => {
    await mount({ ...base(), totalOverrides: { net: 50000 } });
    await setValue(netBox(), 'abc');
    await blur(netBox());
    await click(calcButton('Net Assessed Loss')!);
    expect(netBox().value).toBe('');
    expect(netBox().getAttribute('aria-invalid')).toBeNull();
  });

  it('shows the calculated figure in dark text and says when a figure is typed', async () => {
    await mount(base());
    expect(netBox().className).toContain('placeholder:text-[var(--color-neutral-900)]');
    expect(netBox().getAttribute('aria-description')).toBeNull();
    await setValue(netBox(), '5');
    expect(netBox().getAttribute('aria-description')).toBe('typed figure');
    expect(byLabel('Flat amount for Less: Excess').className).not.toContain('placeholder:');
  });

  it('names the box of a step with a blank label by its row number', async () => {
    const c = base();
    await mount({ ...c, chain: c.chain.map((s, i) => (i === 1 ? { ...s, label: ' ' } : s)) });
    expect(byLabel('Figure for step 2')).not.toBeNull();
  });
});
