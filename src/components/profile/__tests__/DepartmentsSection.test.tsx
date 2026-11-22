// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useProfileStore } from '@/stores/profile-store';
import { DepartmentsSection } from '../DepartmentsSection';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const sw = (name: string) =>
  container.querySelector(`[role="switch"][aria-label="${name}"]`) as HTMLButtonElement;
const enabled = () => useProfileStore.getState().profile.enabledDepartments;

beforeEach(async () => {
  useProfileStore.getState().updateProfile({ enabledDepartments: undefined });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<DepartmentsSection />); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('DepartmentsSection', () => {
  it('lists four departments in order', () => {
    const labels = Array.from(container.querySelectorAll('[role="switch"]')).map(s => s.getAttribute('aria-label'));
    expect(labels).toEqual(['Engineering', 'Fire', 'Marine', 'Misc']);
  });

  it('only Marine is switchable; others disabled with Coming soon', () => {
    expect(sw('Marine').disabled).toBe(false);
    for (const n of ['Engineering', 'Fire', 'Misc']) expect(sw(n).disabled).toBe(true);
    expect((container.textContent ?? '').match(/Coming soon/g)).toHaveLength(3);
  });

  it('toggling Marine sets then clears enabledDepartments', async () => {
    await act(async () => { sw('Marine').click(); });
    expect(enabled()).toEqual(['marine']);
    expect(sw('Marine').getAttribute('aria-checked')).toBe('true');
    await act(async () => { sw('Marine').click(); });
    expect(enabled()).toEqual([]);
  });
});
