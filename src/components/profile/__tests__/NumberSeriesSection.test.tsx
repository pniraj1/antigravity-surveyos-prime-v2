// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/numbering/counter', () => ({
  peekNextNumber: vi.fn(),
  setNextNumber: vi.fn(),
}));

import { toast } from 'sonner';
import { peekNextNumber, setNextNumber } from '@/lib/numbering/counter';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { NumberSeriesSection } from '../NumberSeriesSection';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const input = (name: string) => container.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
const save = (name: string) => container.querySelector(`button[aria-label="Save ${name}"]`) as HTMLButtonElement;
const radio = (name: string) =>
  Array.from(container.querySelectorAll('label')).find(l => l.textContent?.includes(name))?.querySelector('input[type="radio"]') as HTMLInputElement;
const FINAL = 'Next final report no.';

async function type(el: HTMLInputElement, v: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function mount() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<NumberSeriesSection />); });
}

beforeEach(async () => {
  vi.clearAllMocks();
  useProfileStore.getState().resetProfile();
  useAuthStore.setState({ activeWorkspaceUid: 'ownerA', isTeamMember: false } as never);
  vi.mocked(peekNextNumber).mockImplementation(async (_d, _u, s) => (s === 'report-final' ? 'FIN/2026/046' : 'SPO/2026/012'));
  vi.mocked(setNextNumber).mockResolvedValue(undefined);
  await mount();
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('NumberSeriesSection', () => {
  it('prefills from the counter', () => {
    expect(input(FINAL).value).toBe('FIN/2026/046');
    expect(input('Next spot report no.').value).toBe('SPO/2026/012');
  });

  it('saves the typed next number', async () => {
    await type(input(FINAL), 'FIN/2026/100');
    await act(async () => { save(FINAL).click(); });
    expect(setNextNumber).toHaveBeenCalledWith(expect.anything(), 'ownerA', 'report-final', 'FIN/2026/100');
    expect(toast.success).toHaveBeenCalledWith('Saved');
  });

  it('warns but still saves when going backwards', async () => {
    await type(input(FINAL), 'FIN/2026/010');
    expect(container.textContent).toContain('Numbers after this may repeat old ones.');
    await act(async () => { save(FINAL).click(); });
    expect(setNextNumber).toHaveBeenCalledWith(expect.anything(), 'ownerA', 'report-final', 'FIN/2026/010');
  });

  it('previews the number after the typed one', async () => {
    await type(input(FINAL), 'FIN/2026/100');
    expect(container.textContent).toContain('After that: FIN/2026/101');
    await type(input(FINAL), '045/DIS/26-27');
    expect(container.textContent).toContain('After that: 045/DIS/26-28');
    await type(input(FINAL), 'ABC');
    expect(container.textContent).toContain(`No running number found in this — reports after it restart at FIN/${new Date().getFullYear()}/001`);
  });

  it('explains a permission failure', async () => {
    vi.mocked(setNextNumber).mockRejectedValue({ code: 'permission-denied' });
    await act(async () => { save(FINAL).click(); });
    expect(toast.error).toHaveBeenCalledWith('Not allowed to change the series — check your subscription or team access');
  });

  it('explains an offline failure', async () => {
    vi.mocked(setNextNumber).mockRejectedValue(new Error('offline'));
    await act(async () => { save(FINAL).click(); });
    expect(toast.error).toHaveBeenCalledWith('Needs a connection to save');
  });

  it('defaults to Same as the report number checked', () => {
    expect(radio('Same as the report number').checked).toBe(true);
    expect(radio('Separate invoice series').checked).toBe(false);
  });

  it('clicking Separate invoice series sets useInvoiceSeries true', async () => {
    await act(async () => { radio('Separate invoice series').click(); });
    expect(useProfileStore.getState().profile.useInvoiceSeries).toBe(true);
    expect(radio('Separate invoice series').checked).toBe(true);
    expect(radio('Same as the report number').checked).toBe(false);
  });

  it('hides the invoice series radio group for team members', async () => {
    await act(async () => { useAuthStore.setState({ isTeamMember: true } as never); });
    expect(container.querySelector('fieldset')).toBeNull();
    expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(0);
  });

  it('disables Separate invoice series when invoicing is not in allowedModules', async () => {
    await act(async () => {
      useProfileStore.setState(s => ({ profile: { ...s.profile, allowedModules: ['motor'] } }));
    });
    expect(radio('Separate invoice series').disabled).toBe(true);
    expect(container.textContent).toContain('Not in your plan');
  });
});

describe('NumberSeriesSection when the counter cannot be read', () => {
  it('leaves the input empty and says why', async () => {
    act(() => root.unmount()); container.remove();
    vi.mocked(peekNextNumber).mockRejectedValue(new Error('offline'));
    await mount();
    expect(input(FINAL).value).toBe('');
    expect(container.textContent).toContain("Couldn't read the current number");
  });
});

describe('NumberSeriesSection when the firm changes', () => {
  it('drops the first firm value and ignores its late answer', async () => {
    act(() => root.unmount()); container.remove();
    let releaseA!: (v: string) => void;
    vi.mocked(peekNextNumber).mockImplementation((_d, uid) =>
      uid === 'ownerA' ? new Promise<string>(r => { releaseA = r; }) : new Promise<string>(() => {}));
    await mount();
    await act(async () => { useAuthStore.setState({ activeWorkspaceUid: 'ownerB' } as never); });
    await act(async () => { releaseA('FIN/2026/777'); });
    expect(input(FINAL).value).toBe('');
  });
});
