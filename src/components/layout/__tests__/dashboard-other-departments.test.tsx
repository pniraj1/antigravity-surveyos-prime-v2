// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
const rightsState = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rightsState.modules, seesEarnings: true, invoicing: true }) }));
vi.mock('@/components/onboarding/GettingStartedCard', () => ({ GettingStartedCard: () => <p>getting-started</p> }));
vi.mock('@/components/dashboard/OtherDepartmentsList', () => ({ OtherDepartmentsList: () => <p>other-list</p> }));

import { DashboardContent } from '../Dashboard';
import { useUIStore } from '@/stores/ui-store';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const render = async (archived = false) => {
  await act(async () => { root.render(<DashboardContent initialShowArchived={archived} />); });
};

beforeEach(() => {
  rightsState.modules = ['motor', 'marine'];
  useAuthStore.setState({ activeWorkspaceUid: 'u1' } as never);
  useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('Claims screen: Other departments', () => {
  it('shows after a Firm link from a department (lastPlace still that department) (Minor 5)', async () => {
    useUIStore.setState({ lastPlace: 'marine' });
    await render();
    expect(container.textContent).toContain('Other departments');
  });
  it('hides when Motor was chosen', async () => {
    useUIStore.setState({ lastPlace: 'motor' });
    await render();
    expect(container.textContent).not.toContain('Other departments');
  });
  it('hides on the archived view (Minor 9)', async () => {
    useUIStore.setState({ lastPlace: 'all' });
    await render(true);
    expect(container.textContent).not.toContain('Other departments');
  });
});

describe('Claims screen: without the Motor module', () => {
  it('no motor: no motor table, stats or New claim', async () => {
    rightsState.modules = ['marine', 'fire'];
    useUIStore.setState({ lastPlace: 'all' });
    await render();
    expect(container.querySelector('#claims-table')).toBeNull();
    expect(container.textContent).not.toContain('New claim');
    expect(container.textContent).not.toContain('Recent claims');
    expect(container.textContent).not.toContain('Fees overview');
    expect(container.textContent).toContain('Claims');
    expect(container.textContent).toContain('other-list');
  });
  it('no motor: no getting-started card (its buttons open the motor dialog)', async () => {
    rightsState.modules = ['marine'];
    useUIStore.setState({ lastPlace: 'all' });
    await render();
    expect(container.textContent).not.toContain('getting-started');
  });
  it('motor user unchanged', async () => {
    rightsState.modules = ['motor', 'marine'];
    useUIStore.setState({ lastPlace: 'all' });
    await render();
    expect(container.querySelector('#claims-table')).not.toBeNull();
    expect(container.textContent).toContain('Recent claims');
    expect(container.textContent).toContain('Other departments');
  });
});
