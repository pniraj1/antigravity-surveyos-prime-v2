// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { SiteNotes } from '../SiteNotes';
import type { SiteNotes as Notes } from '@/types/non-motor';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const mount = async (notes: Notes | undefined, onChange: (n: Notes) => void) => {
  await act(async () => { root.render(<SiteNotes notes={notes} onChange={onChange} />); });
};
const box = (label: string) => {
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

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('SiteNotes', () => {
  it('shows three empty boxes reachable by label when notes are undefined', async () => {
    await mount(undefined, vi.fn());
    for (const l of ['Seen by me', 'Told to me', 'Done by me']) expect(box(l).value).toBe('');
  });

  it('typing in Seen by me with undefined notes fills the other fields with empty text', async () => {
    const onChange = vi.fn();
    await mount(undefined, onChange);
    await type(box('Seen by me'), 'x');
    expect(onChange).toHaveBeenCalledWith({ seen: 'x', told: '', done: '' });
  });

  it('typing in Told to me keeps the other two fields', async () => {
    const onChange = vi.fn();
    await mount({ seen: 'a', told: 'b', done: 'c' }, onChange);
    expect(box('Done by me').value).toBe('c');
    await type(box('Told to me'), 'new');
    expect(onChange).toHaveBeenCalledWith({ seen: 'a', told: 'new', done: 'c' });
  });

  it('states the we-observed rule and a hint per box', async () => {
    await mount(undefined, vi.fn());
    expect(container.textContent).toContain("Only what is in 'Seen by me' may be written as 'we observed'.");
    expect(container.textContent).toContain('What you saw yourself');
    expect(container.textContent).toContain("What the insured's people told you");
    expect(container.textContent).toContain('What you did and advised');
  });

  it('two instances on one page have unique ids and independent labels', async () => {
    const a = vi.fn(); const b = vi.fn();
    await act(async () => {
      root.render(<><div id="one"><SiteNotes notes={undefined} onChange={a} /></div><div id="two"><SiteNotes notes={undefined} onChange={b} /></div></>);
    });
    const ids = Array.from(container.querySelectorAll('textarea, p[id]')).map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const first = container.querySelector('#one')!;
    const l = Array.from(first.querySelectorAll('label')).find((x) => x.textContent === 'Seen by me')!;
    await type(first.querySelector<HTMLTextAreaElement>(`[id="${l.htmlFor}"]`)!, 'x');
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });
});
