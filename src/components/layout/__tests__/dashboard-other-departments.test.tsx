// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: ['motor', 'marine'], seesEarnings: true, invoicing: true }) }));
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
