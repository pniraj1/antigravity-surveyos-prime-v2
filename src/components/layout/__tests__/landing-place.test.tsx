// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const rights = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules }) }));
const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

import { useProfileStore } from '@/stores/profile-store';
import { useUIStore } from '@/stores/ui-store';
import { useLandOnLastPlace, resetLandingForTests } from '@/hooks/useLandOnLastPlace';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let shown = '';
function Probe({ ready = true, eligible = true }: { ready?: boolean; eligible?: boolean }) {
  shown = useLandOnLastPlace(ready, eligible) ? 'splash' : 'dashboard';
  return null;
}

/** The document the browser first loaded in this page load (client hops never change it). */
const bootAt = (url: string) =>
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ name: `http://localhost${url}` } as PerformanceEntry]);

let container: HTMLDivElement;
let root: Root;
const render = async (props: { ready?: boolean; eligible?: boolean } = {}) => {
  await act(async () => { root.render(<Probe {...props} />); });
};

beforeEach(() => {
  vi.clearAllMocks();
  resetLandingForTests();
  rights.modules = ['motor', 'marine'];
  window.history.replaceState(null, '', '/');
  bootAt('/');
  useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
  useUIStore.setState({ lastPlace: 'marine' });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

describe('landing on the last place', () => {
  it('goes to the last department', async () => {
    await render();
    expect(replace).toHaveBeenCalledWith('/w/marine/');
  });
  it('only once per page load', async () => {
    await render();
    await act(async () => { root.unmount(); root = createRoot(container); });
    await render();
    expect(replace).toHaveBeenCalledTimes(1);
  });
  it('keeps the splash up while leaving, so Dashboard (useRouteSync) never mounts under the hop', async () => {
    await render();
    expect(shown).toBe('splash');
  });
  it('never redirects a later visit to / when the page load began on a department (Firm Claims)', async () => {
    bootAt('/w/marine/');
    await render();
    expect(replace).not.toHaveBeenCalled();
    expect(shown).toBe('dashboard');
  });
  it('decides at the first ready render: once auth resolved without landing, a later change never yanks', async () => {
    await render({ ready: true, eligible: false }); // e.g. Drive gate showing
    await render({ ready: true, eligible: true });
    expect(replace).not.toHaveBeenCalled();
  });
  it('waits for auth before deciding', async () => {
    await render({ ready: false });
    expect(replace).not.toHaveBeenCalled();
    await render({ ready: true });
    expect(replace).toHaveBeenCalledWith('/w/marine/');
  });
  it('skips landing when the UI store has not hydrated yet', async () => {
    vi.spyOn(useUIStore.persist, 'hasHydrated').mockReturnValue(false);
    await render();
    expect(replace).not.toHaveBeenCalled();
    vi.mocked(useUIStore.persist.hasHydrated).mockReturnValue(true);
    await render();
    expect(replace).not.toHaveBeenCalled();
  });
  it('stays put when the first load had ?tab', async () => {
    bootAt('/?tab=invoices');
    await render();
    expect(replace).not.toHaveBeenCalled();
  });
  it('stays put when the first load had ?claim', async () => {
    bootAt('/?claim=c1&tab=details');
    await render();
    expect(replace).not.toHaveBeenCalled();
  });
  it('stays put for motor-only people', async () => {
    rights.modules = ['motor'];
    useProfileStore.getState().updateProfile({ enabledDepartments: [] });
    await render();
    expect(replace).not.toHaveBeenCalled();
  });
  it('stays put when the last place is All', async () => {
    useUIStore.setState({ lastPlace: 'all' });
    await render();
    expect(replace).not.toHaveBeenCalled();
  });
});
