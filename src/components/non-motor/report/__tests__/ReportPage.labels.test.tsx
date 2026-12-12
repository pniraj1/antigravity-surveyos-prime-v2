// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import { ReportPage } from '../ReportPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base = (): NonMotorClaim => ({
  ...newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 }),
  lineItems: [{
    id: 'l1', particulars: 'Parts', uom: 'nos', claimedQty: 1, claimedRate: 250000, claimedAmount: null,
    assessedQty: 1, assessedRate: 200000, assessedAmount: null, remarks: '',
  }],
});

// key, box name, default text
const LABELS: [string, string, string][] = [
  ['title', 'Report heading', 'Final Survey Report'],
  ['items.particulars', 'Particulars heading', 'Particulars'],
  ['items.uom', 'UOM heading', 'UOM'],
  ['items.claimed', 'Claimed heading', 'Claimed'],
  ['items.assessed', 'Assessed heading', 'Assessed'],
  ['items.qty', 'Qty heading', 'Qty'],
  ['items.rate', 'Rate heading', 'Rate'],
  ['items.amount', 'Amount heading', 'Amount (₹)'],
  ['items.remarks', 'Remarks heading', 'Remarks'],
  ['items.total', 'Items total label', 'Total'],
  ['chain.linesTotal', 'Total of line items label', 'Total of line items (assessed)'],
  ['chain.gross', 'Gross Assessed Loss label', 'Gross Assessed Loss'],
  ['chain.net', 'Net Assessed Loss label', 'Net Assessed Loss'],
];

const print = (claim: NonMotorClaim) =>
  renderToStaticMarkup(<ReportPage claim={claim} profile={useProfileStore.getState().profile} mode="print" />);

let container: HTMLDivElement;
let root: Root;
let current: NonMotorClaim;

function Harness({ initial }: { initial: NonMotorClaim }) {
  const [claim, setClaim] = useState(initial);
  current = claim;
  return <ReportPage claim={claim} profile={useProfileStore.getState().profile} mode="edit" onChange={setClaim} />;
}
const mount = async (c: NonMotorClaim) => { await act(async () => { root.render(<Harness initial={c} />); }); };
// Qty, Rate and Amount appear under both Claimed and Assessed: the first box stands for the pair.
const box = (name: string) => container.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
const type = async (el: HTMLInputElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const hasUndefined = (v: unknown): boolean =>
  v === undefined || (typeof v === 'object' && v !== null && Object.values(v).some(hasUndefined));

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('reworded labels', () => {
  it('a claim without labels prints the defaults', () => {
    const html = print(base());
    for (const [, , text] of LABELS) expect(html).toContain(text);
    expect(html).not.toContain('<input');
  });

  it.each(LABELS)('%s: typed text prints, clearing restores the default', async (key, name, fallback) => {
    await mount(base());
    expect(box(name).value).toBe(fallback);
    await type(box(name), 'Zed words');
    expect(current.labels?.[key]).toBe('Zed words');
    expect(print(current)).toContain('Zed words');
    await type(box(name), '');
    expect(current.labels && key in current.labels).toBeFalsy();
    expect(hasUndefined(current)).toBe(false);
    expect(print(current)).toContain(fallback);
  });

  it('a heading cleared to retype stays empty until the box is left', async () => {
    await mount(base());
    const heading = box('Report heading');
    await act(async () => { heading.focus(); });
    await type(heading, '');
    expect(heading.value).toBe('');
    await type(heading, 'Interim Report');
    expect(current.labels?.title).toBe('Interim Report');
    await type(heading, '');
    await act(async () => { heading.blur(); });
    expect(heading.value).toBe('Final Survey Report');
  });

  it('retyping the default stores nothing', async () => {
    await mount(base());
    await type(box('Report heading'), 'Final Survey Report');
    expect(current.labels && 'title' in current.labels).toBeFalsy();
  });

  it('a locked header row can be reworded but not removed, and keeps its key', async () => {
    await mount(base());
    const field = base().header.find((f) => f.locked)!;
    const input = Array.from(container.querySelectorAll<HTMLInputElement>('input[aria-label="Field name"]'))
      .find((i) => i.value === field.label)!;
    await type(input, 'My claim number');
    expect(current.header.find((f) => f.key === field.key)?.label).toBe('My claim number');
    expect(input.closest('tr')!.querySelector('button')).toBeNull();
    expect(print(current)).toContain('My claim number');
  });
});
