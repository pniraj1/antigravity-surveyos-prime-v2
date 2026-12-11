// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GuidedSteps } from '../GuidedSteps';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import { buildMessage1 } from '@/lib/non-motor/claim-check/request-builder';
import { REQUIRED_DOCS } from '@/lib/non-motor/claim-check/required-docs';
import type { NonMotorClaim } from '@/types/non-motor';
import type { ClaimCheckRun } from '@/lib/non-motor/claim-check/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fx = (n: string) =>
  readFileSync(join(process.cwd(), 'src/lib/non-motor/claim-check/__tests__/fixtures', n), 'utf8');
const ANSWER1 = fx('answer1.txt');
const ANSWER2 = fx('answer2.txt');

const fresh = (): NonMotorClaim =>
  newClaimFromTemplate('marine', {
    id: 'c1', ownerId: 'o1', insuredName: 'Test Traders', insurerName: 'Acme', ourRef: 'R1', now: 1,
  });

let container: HTMLDivElement;
let root: Root;

const mount = async (claim: NonMotorClaim, onRun: (r: ClaimCheckRun) => void = vi.fn()) => {
  await act(async () => { root.render(<GuidedSteps claim={claim} onRun={onRun} />); });
};
const text = () => container.textContent ?? '';
const area = (label: string) => {
  const l = Array.from(container.querySelectorAll('label')).find((x) => x.textContent === label)!;
  return container.querySelector<HTMLTextAreaElement>(`#${l.htmlFor}`)!;
};
const type = async (el: HTMLTextAreaElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => {
    set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const button = (label: string) =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent === label)!;
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); };
const PASTE1 = "Paste NotebookLM's answer here";
const PASTE2 = "Paste NotebookLM's second answer here";
const check = async (box: string, value: string) => {
  await type(area(box), value);
  const buttons = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === 'Check answer');
  await click(box === PASTE1 ? buttons[0] : buttons[1]);
};

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('GuidedSteps', () => {
  it('has a native progress, an ordered list and a current step', async () => {
    await mount(fresh());
    expect(container.querySelector('progress')).not.toBeNull();
    expect(container.querySelector('ol')).not.toBeNull();
    expect(container.querySelectorAll('[aria-current="step"]').length).toBe(1);
  });

  it('step 1 links to NotebookLM safely and names the claim', async () => {
    await mount(fresh());
    const a = container.querySelector<HTMLAnchorElement>('a[href="https://notebooklm.google.com"]')!;
    expect(a.target).toBe('_blank');
    expect(a.rel).toBe('noopener noreferrer');
    expect(text()).toContain('Test Traders');
  });

  it('step 2 warns about the policy until it is ticked and has the do-not-upload line', async () => {
    await mount(fresh());
    const warn = REQUIRED_DOCS.find((d) => d.id === 'policy')!.warnIfMissing!;
    expect(text()).toContain(warn);
    expect(text()).toContain('Do not upload your own calculation or consent mail');
    const policy = Array.from(container.querySelectorAll<HTMLInputElement>('input[type=checkbox]'))
      .find((i) => container.querySelector(`label[for="${i.id}"]`)?.textContent === 'Insurance policy')!;
    await click(policy);
    expect(text()).not.toContain(warn);
  });

  it('site notes block is a copy button holding the typed notes', async () => {
    const claim = { ...fresh(), siteNotes: { seen: 'wet cartons', told: 'driver braked', done: 'took photos' } };
    await mount(claim);
    expect(button('Copy site notes')).toBeDefined();
    const ta = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Copy site notes text"]')!;
    expect(ta.value).toBe(
      "SURVEYOR'S SITE NOTES\n\nSeen by me:\nwet cartons\n\nTold to me:\ndriver braked\n\nDone by me:\ntook photos",
    );
    expect(button('Copy writing rules')).toBeDefined();
  });

  it('step 3 shows message 1 exactly', async () => {
    await mount(fresh());
    const ta = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Copy message 1 text"]')!;
    expect(ta.value).toBe(buildMessage1());
  });

  it('empty paste in step 4 shows the message and keeps step 5 closed', async () => {
    await mount(fresh());
    await check(PASTE1, '   ');
    const status = Array.from(container.querySelectorAll('[role=status]')).map((e) => e.textContent);
    expect(status).toContain('No facts found — paste the whole answer including the lines starting with F1');
    expect(container.querySelector('textarea[aria-label="Copy message 2 text"]')).toBeNull();
  });

  it('answer 1 shows counts and opens step 5', async () => {
    await mount(fresh());
    await check(PASTE1, ANSWER1);
    expect(text()).toMatch(/\d+ facts, \d+ doubts, \d+ questions/);
    expect(container.querySelector('textarea[aria-label="Copy message 2 text"]')).not.toBeNull();
  });

  it('does not parse on every keystroke', async () => {
    await mount(fresh());
    await type(area(PASTE1), ANSWER1);
    expect(text()).not.toMatch(/\d+ facts,/);
  });

  it('ignores a locked section header in the pasted answer', async () => {
    const onRun = vi.fn();
    await mount(fresh(), onRun);
    await check(PASTE1, ANSWER1);
    await check(PASTE2, '=== adequacyOfPacking ===\nF1 is fine. [F10]\n');
    expect(text()).toContain('No sections found — paste the whole answer including the lines that start with ===');
    expect(onRun).not.toHaveBeenCalled();
  });

  it('completes once, and not twice on a double click', async () => {
    const onRun = vi.fn();
    await mount(fresh(), onRun);
    await check(PASTE1, ANSWER1);
    await check(PASTE2, ANSWER2);
    expect(text()).toMatch(/\d+ sections? found/);
    await click(Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === 'Check answer')[1]);
    expect(onRun).toHaveBeenCalledTimes(1);
    const run = onRun.mock.calls[0][0] as ClaimCheckRun;
    expect(run.facts.length).toBeGreaterThan(0);
    expect(run.drafts.length).toBeGreaterThan(0);
    expect(run.drafts.some((d) => d.key === 'adequacyOfPacking')).toBe(false);
  });

  it('never throws on garbage', async () => {
    const onRun = vi.fn();
    await mount(fresh(), onRun);
    const junk = Array.from({ length: 100000 }, (_, i) => '!@#$%^&*()[]{}|=-_+;:,.<>?/~`'[i % 29]).join('');
    await check(PASTE1, junk);
    await check(PASTE2, junk);
    expect(text()).toContain('No facts found');
    expect(onRun).not.toHaveBeenCalled();
  });

  it('garbage in step 6 after a valid step 4 shows no sections and does not run', async () => {
    const onRun = vi.fn();
    await mount(fresh(), onRun);
    await check(PASTE1, ANSWER1);
    const junk = Array.from({ length: 100000 }, (_, i) => '!@#$%^&*()[]{}|=-_+;:,.<>?/~`'[i % 29]).join('');
    await check(PASTE2, junk);
    expect(text()).toContain('No sections found');
    expect(onRun).not.toHaveBeenCalled();
  });

  it('re-checking step 4 clears step 6 and the next run uses the new facts', async () => {
    const onRun = vi.fn();
    await mount(fresh(), onRun);
    await check(PASTE1, ANSWER1);
    await check(PASTE2, ANSWER2);
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(text()).toContain('Step 6: Paste the answer here (done)');
    await check(PASTE1, `${ANSWER1}\nF999 | Extra | thing | x.pdf, p. 1\n`);
    expect(text()).not.toContain('Step 6: Paste the answer here (done)');
    expect(text()).not.toMatch(/\d+ sections? found/);
    await check(PASTE2, ANSWER2);
    expect(onRun).toHaveBeenCalledTimes(2);
    const [first, second] = onRun.mock.calls.map((c) => c[0] as ClaimCheckRun);
    expect(second.facts).not.toEqual(first.facts);
    expect(second.facts.length).toBeGreaterThan(first.facts.length);
  });
});

describe('GuidedSteps I3', () => {
  it('step 2 calls the finished reports examples of style', async () => {
    await mount(fresh());
    expect(text()).toContain('Also add two of your own finished reports of other claims, as examples of your style.');
    expect(text()).not.toContain('of the same kind');
  });
});
