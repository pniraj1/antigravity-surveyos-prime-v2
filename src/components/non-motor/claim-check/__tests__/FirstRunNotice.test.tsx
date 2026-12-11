// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { FirstRunNotice } from '../FirstRunNotice';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'claimCheckNoticeAccepted';
let container: HTMLDivElement;
let root: Root;

const mount = async (onAccept: () => void) => {
  await act(async () => { root.render(<FirstRunNotice onAccept={onAccept} />); });
};

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe('FirstRunNotice', () => {
  it('shows the plain-words notice until accepted', async () => {
    await mount(vi.fn());
    const text = container.textContent ?? '';
    expect(text).toContain('own computer');
    expect(text).toContain('NotebookLM');
    expect(text).toContain('SurveyOS does not receive them');
    expect(text).toContain('you are responsible');
    expect(container.querySelector('dialog')).not.toBeNull();
  });

  it('I understand calls onAccept once, stores the key and then renders nothing', async () => {
    const onAccept = vi.fn();
    await mount(onAccept);
    const btn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'I understand')!;
    await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(KEY)).toBe('true');
    expect(container.querySelector('dialog')).toBeNull();
  });

  it('Escape (cancel) does not accept or close', async () => {
    const onAccept = vi.fn();
    await mount(onAccept);
    const d = container.querySelector('dialog')!;
    const ev = new Event('cancel', { cancelable: true });
    await act(async () => { d.dispatchEvent(ev); });
    expect(ev.defaultPrevented).toBe(true);
    expect(onAccept).not.toHaveBeenCalled();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(container.querySelector('dialog')).not.toBeNull();
  });

  it('renders nothing when already accepted', async () => {
    localStorage.setItem(KEY, 'true');
    await mount(vi.fn());
    expect(container.querySelector('dialog')).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('does not crash when localStorage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    const onAccept = vi.fn();
    await mount(onAccept);
    const btn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'I understand')!;
    await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  describe('native close without accepting', () => {
    const showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
    beforeEach(() => {
      showModal.mockClear();
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: showModal, configurable: true, writable: true });
    });
    afterEach(() => { Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal'); });

    it('re-opens the dialog when it closes before acceptance', async () => {
      await mount(vi.fn());
      const d = container.querySelector('dialog')!;
      expect(showModal).toHaveBeenCalledTimes(1);
      d.removeAttribute('open');
      await act(async () => { d.dispatchEvent(new Event('close')); });
      expect(showModal).toHaveBeenCalledTimes(2);
      expect(d.hasAttribute('open')).toBe(true);
    });

    it('accepting does not re-open', async () => {
      const onAccept = vi.fn();
      await mount(onAccept);
      const btn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'I understand')!;
      await act(async () => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
      expect(onAccept).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem(KEY)).toBe('true');
      expect(showModal).toHaveBeenCalledTimes(1);
      expect(container.querySelector('dialog')).toBeNull();
    });
  });
});

describe('FirstRunNotice layout', () => {
  it('centres the dialog (Tailwind preflight resets its margin)', async () => {
    await mount(vi.fn());
    expect(container.querySelector('dialog')!.className).toContain('m-auto');
  });
});
