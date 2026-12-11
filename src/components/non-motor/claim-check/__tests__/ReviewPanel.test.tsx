// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act, useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ReviewPanel } from '../ReviewPanel';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import type { ClaimCheckRun } from '@/lib/non-motor/claim-check/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const claim0 = (): NonMotorClaim =>
  newClaimFromTemplate('marine', { id: 'c1', ownerId: 'o1', insuredName: 'T', insurerName: 'A', ourRef: 'R', now: 1 });
const ok = (text: string) => ({ text, factIds: ['F1'], status: 'ok' as const });
const runOf = (over: Partial<ClaimCheckRun> = {}): ClaimCheckRun => ({
  id: 'r1', createdAt: 1,
  facts: [{ id: 'F1', what: 'Vessel', value: 'MV Test', source: 'bl-very-long-file-name.pdf p.2' }],
  doubts: [{ n: 1, text: 'Weight differs', factIds: ['F1'], done: false, note: '' }],
  questions: ['Who signed?'],
  suggestion: { outcome: 'Withdrawn', evidence: 'letter' },
  drafts: [
    { key: 'supposedCause', sentences: [ok('Rain entered.')] },
    { key: 'natureOfPacking', sentences: [ok('Packed in cartons.'), { text: 'Loss was 5%.', factIds: [], status: 'flagged', reason: 'Figure not in documents' },
      { text: 'Bad one.', factIds: [], status: 'dropped', reason: 'No source' }] },
    { key: 'assessmentOfLoss', sentences: [ok('We assess 100.')] },
  ],
  ...over,
});

let container: HTMLDivElement;
let root: Root;
let latest: { claim: NonMotorClaim; run: ClaimCheckRun };
const onRunSpy = vi.fn();

function Harness({ c, r }: { c: NonMotorClaim; r: ClaimCheckRun }) {
  const [claim, setClaim] = useState(c);
  const [run, setRun] = useState(r);
  useEffect(() => { latest = { claim, run }; });
  return <ReviewPanel claim={claim} run={run} onClaim={setClaim} onRun={(x) => { onRunSpy(x); setRun(x); }} />;
}
const mount = async (c = claim0(), r = runOf()) => { await act(async () => { root.render(<Harness c={c} r={r} />); }); };
const btn = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  ?? Array.from(container.querySelectorAll('button')).find((b) => b.textContent === label) ?? null;
const click = async (el: Element | null) => { await act(async () => { (el as HTMLElement).click(); }); };
const body = (c: NonMotorClaim, key: string) => c.sections.find((s) => s.key === key)!.body;

beforeEach(() => {
  onRunSpy.mockClear();
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

describe('ReviewPanel', () => {
  it('inserts into an empty section without a confirm', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    await mount();
    await click(btn('Insert Supposed Cause'));
    expect(body(latest.claim, 'supposedCause')).toBe('Rain entered.');
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before replacing text and does nothing when declined', async () => {
    const c = claim0();
    c.sections = c.sections.map((s) => (s.key === 'supposedCause' ? { ...s, body: 'Mine.' } : s));
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await mount(c);
    await click(btn('Insert Supposed Cause'));
    expect(confirm).toHaveBeenCalled();
    expect(body(latest.claim, 'supposedCause')).toBe('Mine.');
    confirm.mockReturnValue(true);
    await click(btn('Insert Supposed Cause'));
    expect(body(latest.claim, 'supposedCause')).toBe('Rain entered.');
  });

  it('never inserts a flagged or withheld sentence, and shows the reasons', async () => {
    await mount();
    expect(container.textContent).toContain('Figure not in documents');
    expect(container.textContent).toContain('No source');
    await click(btn('Insert Nature of Packing'));
    expect(body(latest.claim, 'natureOfPacking')).toBe('Packed in cartons.');
  });

  it('lists sections in template order, not pasted order', async () => {
    await mount();
    const titles = Array.from(container.querySelectorAll('h4')).map((h) => h.textContent);
    expect(titles.indexOf('Nature of Packing')).toBeLessThan(titles.indexOf('Supposed Cause'));
    expect(titles.indexOf('Supposed Cause')).toBeLessThan(titles.indexOf('Assessment of Loss'));
  });

  it('shows locked sections as Yours with no buttons or draft text, even if a draft exists', async () => {
    await mount();
    expect(container.textContent).toContain('Yours — write this yourself');
    expect(btn('Insert Assessment of Loss')).toBeNull();
    expect(btn('Edit Assessment of Loss')).toBeNull();
    expect(container.textContent).not.toContain('We assess 100.');
  });

  it('Edit inserts the surveyor-edited text', async () => {
    await mount();
    await click(btn('Edit Supposed Cause'));
    const ta = container.querySelector<HTMLTextAreaElement>('textarea[id$="-e"]')!;
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    await act(async () => { set.call(ta, 'My words.'); ta.dispatchEvent(new Event('input', { bubbles: true })); });
    await click(btn('Insert edited text'));
    expect(body(latest.claim, 'supposedCause')).toBe('My words.');
  });

  it('Drop removes the draft and saves the run', async () => {
    await mount();
    await click(btn('Drop Supposed Cause'));
    expect(btn('Insert Supposed Cause')).toBeNull();
    expect(latest.run.drafts.map((d) => d.key)).not.toContain('supposedCause');
    expect(onRunSpy).toHaveBeenCalled();
    expect(document.activeElement).not.toBe(document.body);
  });

  it('Cancel edit returns focus to the Edit button', async () => {
    await mount();
    await click(btn('Edit Supposed Cause'));
    await click(btn('Cancel edit'));
    expect(document.activeElement).toBe(btn('Edit Supposed Cause'));
  });

  it('Confirm Withdrawn sets ending only on press', async () => {
    await mount();
    expect(latest.claim.ending).toBe('open');
    await click(btn('Confirm report type'));
    expect(latest.claim.ending).toBe('withdrawn');
  });

  it('Confirm Settled sets settled', async () => {
    await mount(claim0(), runOf({ suggestion: { outcome: 'Settled', evidence: 'x' } }));
    expect(latest.claim.ending).toBe('open');
    await click(btn('Confirm report type'));
    expect(latest.claim.ending).toBe('settled');
  });

  it('shows not clear for a missing suggestion and disables Confirm', async () => {
    await mount(claim0(), runOf({ suggestion: null }));
    expect(container.textContent).toContain('Outcome: not clear');
    expect(btn('Confirm report type')!.disabled).toBe(true);
  });

  it('renders facts as a table with header cells and a scroll region', async () => {
    await mount();
    expect(container.querySelectorAll('table thead th').length).toBe(4);
    expect(container.querySelector('[role="region"][tabindex="0"]')).not.toBeNull();
    expect(container.textContent).toContain('bl-very-long-file-name.pdf p.2');
  });

  it('a doubt tick calls onRun with done, a note saves on blur', async () => {
    await mount();
    const box = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    await click(box);
    expect(latest.run.doubts[0].done).toBe(true);
    const ta = container.querySelector<HTMLTextAreaElement>('textarea')!;
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    await act(async () => { set.call(ta, 'checked'); ta.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { ta.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
    expect(latest.run.doubts[0].note).toBe('checked');
  });
});

describe('ReviewPanel final review fixes', () => {
  const cited = () => runOf({
    drafts: [{ key: 'supposedCause', sentences: [
      { text: 'We visited on 18/06/2026 [F1].', factIds: ['F1'], status: 'ok' },
      { text: 'Rain entered the hold [F1] and wetted cartons [F1].', factIds: ['F1'], status: 'ok' },
    ] }],
  });
  it('I1: Insert writes no fact-ID brackets; the review screen still shows them', async () => {
    await mount(claim0(), cited());
    expect(container.textContent).toContain('[F1]');
    await click(btn('Insert Supposed Cause'));
    const b = body(latest.claim, 'supposedCause');
    expect(b).not.toContain('[F');
    expect(b).toBe('We visited on 18/06/2026. Rain entered the hold and wetted cartons.');
  });
  it('I1: the Edit prefill has no brackets', async () => {
    await mount(claim0(), cited());
    await click(btn('Edit Supposed Cause'));
    const ta = container.querySelector<HTMLTextAreaElement>('textarea[id$="-e"]')!;
    expect(ta.value).not.toContain('[F');
    expect(ta.value).toContain('We visited on 18/06/2026.');
  });
  it('minor: edit mode says the edited text is not checked, linked to the textarea', async () => {
    await mount();
    await click(btn('Edit Supposed Cause'));
    const ta = container.querySelector<HTMLTextAreaElement>('textarea[id$="-e"]')!;
    const note = document.getElementById(ta.getAttribute('aria-describedby') ?? '');
    expect(note?.textContent).toBe('Your edited text is not checked.');
  });
  it('I4: duplicate doubt numbers: a tick changes only that doubt and the run keeps all', async () => {
    const doubts = [
      { n: 1, text: 'First one', factIds: [], done: false, note: '' },
      { n: 1, text: 'Second one', factIds: [], done: false, note: '' },
      { n: 2, text: 'Third one', factIds: [], done: false, note: '' },
    ];
    await mount(claim0(), runOf({ doubts }));
    await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]'));
    expect(latest.run.doubts.map((d) => d.text)).toEqual(['First one', 'Second one', 'Third one']);
    expect(latest.run.doubts.map((d) => d.done)).toEqual([true, false, false]);
  });
});
