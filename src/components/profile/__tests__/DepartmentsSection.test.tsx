// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
const rights = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules }) }));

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
  rights.modules = ['motor', 'marine'];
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

describe('DepartmentsSection rights', () => {
  it('Marine outside rights: off, disabled, Not in your plan, enabledDepartments untouched', async () => {
    rights.modules = ['motor'];
    useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
    await act(async () => { root.render(<DepartmentsSection />); });
    expect(sw('Marine').disabled).toBe(true);
    expect(sw('Marine').getAttribute('aria-checked')).toBe('false');
    expect(container.textContent).toContain('Not in your plan');
    expect(enabled()).toEqual(['marine']);
  });
});
