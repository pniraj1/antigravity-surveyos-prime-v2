// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const { getDoc, setDoc, toastError } = vi.hoisted(() => ({
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...p: string[]) => ({ path: p.join('/') }),
  getDoc,
  setDoc,
}));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));

import { MemberRights } from '../MemberRights';
import { useProfileStore } from '@/stores/profile-store';
import type { AppModule } from '@/lib/rights/rights';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const sw = (name: string) =>
  container.querySelector(`[role="switch"][aria-label="${name}"]`) as HTMLButtonElement;
const snap = (data: object) => ({ exists: () => true, data: () => data });

async function mount(ceiling?: AppModule[]) {
  await act(async () => {
    root.render(<MemberRights email="ravi@diligent.in" ceiling={ceiling} />);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  useProfileStore.getState().resetProfile();
  useProfileStore.getState().updateProfile({ useInvoiceSeries: true });
  setDoc.mockResolvedValue(undefined);
  getDoc.mockResolvedValue(snap({}));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('MemberRights', () => {
  it('shows defaults from hideEarnings', async () => {
    getDoc.mockResolvedValue(snap({ hideEarnings: true }));
    await mount();
    expect(sw('Sees fees and earnings').getAttribute('aria-checked')).toBe('false');
    expect(sw('Assign invoice numbers').getAttribute('aria-checked')).toBe('true');
    expect(sw('Cancel invoices').getAttribute('aria-checked')).toBe('true');
  });

  it('turning off Assign writes canAssignInvoice false', async () => {
    await mount();
    await act(async () => { sw('Assign invoice numbers').click(); });
    expect(setDoc).toHaveBeenCalledWith(
      { path: 'team_members/ravi@diligent.in' }, { canAssignInvoice: false }, { merge: true });
    expect(sw('Assign invoice numbers').getAttribute('aria-checked')).toBe('false');
  });

  it('only ceiling modules are offered', async () => {
    await mount(['fire', 'invoicing']);
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
  });

  it('unticking a module writes the full ticked list', async () => {
    await mount(['fire', 'invoicing']);
    const fire = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { fire.click(); });
    expect(setDoc).toHaveBeenCalledWith(
      expect.anything(), { modules: ['invoicing'] }, { merge: true });
  });

  it('failed save toasts and reverts', async () => {
    await mount();
    setDoc.mockRejectedValue(new Error('denied'));
    await act(async () => { sw('Cancel invoices').click(); });
    expect(toastError).toHaveBeenCalledWith('Could not save rights for ravi@diligent.in');
    expect(sw('Cancel invoices').getAttribute('aria-checked')).toBe('true');
  });

  it('invoicing off disables both invoice switches and shows the hint', async () => {
    getDoc.mockResolvedValue(snap({ modules: ['fire'] }));
    await mount();
    expect(sw('Assign invoice numbers').disabled).toBe(true);
    expect(sw('Cancel invoices').disabled).toBe(true);
    expect(container.textContent).toContain('Needs Invoicing');
    expect(sw('Sees fees and earnings').disabled).toBe(false);
  });

  it('unticking Invoicing disables the switches immediately', async () => {
    await mount(['fire', 'invoicing']);
    expect(sw('Assign invoice numbers').disabled).toBe(false);
    const boxes = container.querySelectorAll('input[type="checkbox"]');
    await act(async () => { (boxes[1] as HTMLInputElement).click(); });
    expect(sw('Assign invoice numbers').disabled).toBe(true);
    expect(sw('Assign invoice numbers').getAttribute('aria-checked')).toBe('false');
  });

  it('failed module save toasts and the checkbox reverts', async () => {
    await mount(['fire', 'invoicing']);
    setDoc.mockRejectedValue(new Error('denied'));
    const fire = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { fire.click(); });
    expect(toastError).toHaveBeenCalledWith('Could not save rights for ravi@diligent.in');
    expect((container.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(true);
  });

  it('failed load shows Retry', async () => {
    getDoc.mockRejectedValueOnce(new Error('offline'));
    await mount();
    expect(container.textContent).toContain('Rights could not be loaded');
    const retry = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Retry')!;
    await act(async () => { retry.click(); });
    expect(sw('Cancel invoices')).toBeTruthy();
  });

  it('keeps saved modules that are outside the current ceiling', async () => {
    getDoc.mockResolvedValue(snap({ modules: ['fire', 'invoicing'] }));
    await mount(['invoicing']);
    const box = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(setDoc).toHaveBeenCalledWith(expect.anything(), { modules: ['fire'] }, { merge: true });
  });

  it('member with no rights record: honest message, no switches', async () => {
    getDoc.mockResolvedValue({ exists: () => false, data: () => undefined });
    await mount();
    expect(container.textContent).toContain('No rights record');
    expect(container.querySelector('[role="switch"]')).toBeNull();
  });

  it('hides invoice switches and Invoicing when useInvoiceSeries is false, while keeping invoicing in saved modules', async () => {
    useProfileStore.getState().updateProfile({ useInvoiceSeries: false });
    await mount(['fire', 'invoicing']);
    expect(sw('Assign invoice numbers')).toBeNull();
    expect(sw('Cancel invoices')).toBeNull();
    expect(sw('Sees fees and earnings')).toBeTruthy();
    expect(container.textContent).not.toContain('Invoicing');
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
    const fire = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { fire.click(); });
    expect(setDoc).toHaveBeenCalledWith(
      expect.anything(), { modules: ['invoicing'] }, { merge: true });
  });
});
