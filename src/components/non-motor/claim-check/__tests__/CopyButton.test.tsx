// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CopyButton } from '../CopyButton';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FAILED = 'Could not copy — select the text below and copy it by hand';
let container: HTMLDivElement;
let root: Root;

const setClipboard = (value: unknown) =>
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
const mount = async () => {
  await act(async () => { root.render(<CopyButton text="Hello message" label="Copy message 1" />); });
};
const button = () => container.querySelector('button')!;
const status = () => container.querySelector('[role="status"]')!;
const click = async () => {
  button().focus();
  await act(async () => { button().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
};

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('CopyButton', () => {
  it('is a real type=button named by its label', async () => {
    await mount();
    expect(button().getAttribute('type')).toBe('button');
    expect(button().textContent).toBe('Copy message 1');
  });

  it('always shows the text in a readonly, named textarea', async () => {
    await mount();
    const ta = container.querySelector('textarea')!;
    expect(ta.value).toBe('Hello message');
    expect(ta.readOnly).toBe(true);
    expect(ta.getAttribute('aria-label')).toBeTruthy();
  });

  it('copies and says Copied in the status element, keeping focus', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    await mount();
    expect(status().textContent).toBe('');
    await click();
    expect(writeText).toHaveBeenCalledWith('Hello message');
    expect(status().textContent).toBe('Copied');
    expect(document.activeElement).toBe(button());
  });

  it('shows the failure text when writeText rejects', async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) });
    await mount();
    await click();
    expect(status().textContent).toBe(FAILED);
  });

  it('shows the failure text, without throwing, when navigator.clipboard is missing', async () => {
    setClipboard(undefined);
    await mount();
    await expect(click()).resolves.toBeUndefined();
    expect(status().textContent).toBe(FAILED);
  });
});
