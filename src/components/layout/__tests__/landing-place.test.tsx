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

function Probe() { useLandOnLastPlace(); return null; }

let container: HTMLDivElement;
let root: Root;
const render = async () => { await act(async () => { root.render(<Probe />); }); };

beforeEach(() => {
  vi.clearAllMocks();
  resetLandingForTests();
  rights.modules = ['motor', 'marine'];
  window.history.replaceState(null, '', '/');
  useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
  useUIStore.setState({ lastPlace: 'marine' });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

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
  it('stays put when the URL has ?tab', async () => {
    window.history.replaceState(null, '', '/?tab=invoices');
    await render();
    expect(replace).not.toHaveBeenCalled();
  });
  it('stays put when the URL has ?claim', async () => {
    window.history.replaceState(null, '', '/?claim=c1&tab=details');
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
