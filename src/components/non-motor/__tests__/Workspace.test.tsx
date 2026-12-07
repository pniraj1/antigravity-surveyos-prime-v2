// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const rights = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[], seesEarnings: true }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules, seesEarnings: rights.seesEarnings }) }));
const search = vi.hoisted(() => ({ q: '' }));
const replace = vi.fn();
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push }),
  useSearchParams: () => new URLSearchParams(search.q),
}));
const list = vi.fn();
const create = vi.fn();
const get = vi.fn().mockResolvedValue(null);
vi.mock('@/lib/non-motor/repo', () => ({
  listNonMotorClaims: (...a: unknown[]) => list(...a),
  createNonMotorClaim: (...a: unknown[]) => create(...a),
  getNonMotorClaim: (...a: unknown[]) => get(...a),
  saveNonMotorClaim: vi.fn(),
}));

import { useProfileStore } from '@/stores/profile-store';
import { useAuthStore } from '@/stores/auth-store';
import { useUIStore } from '@/stores/ui-store';
vi.mock('@/components/layout/sidebar', () => ({
  Sidebar: ({ current }: { current: string }) => <nav data-testid="sidebar" data-current={current} />,
  MobileMenuButton: () => null,
  shouldHideFees: (isTeamMember: boolean, hide: boolean | undefined) => isTeamMember && hide === true,
}));
import { Workspace } from '../Workspace';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const claim = (id: string, insuredName: string, updatedAt: number) => ({
  id, insuredName, insurerName: 'NIA', ourRef: 'R-' + id, ending: 'open', updatedAt, department: 'marine',
});
const render = async () => {
  await act(async () => { root.render(<Workspace dept="marine" />); });
};
const signIn = () => useAuthStore.setState({ user: { uid: 'u1' } as never, activeWorkspaceUid: 'u1', isAuthenticated: true, loading: false });

beforeEach(() => {
  vi.clearAllMocks();
  rights.modules = ['motor', 'marine'];
  rights.seesEarnings = true;
  search.q = '';
  useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
  signIn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('Workspace', () => {
  it('lists claims returned for marine, in the order given (newest first)', async () => {
    list.mockResolvedValue([claim('b', 'Beta Ltd', 2), claim('a', 'Alpha Ltd', 1)]);
    await render();
    expect(list).toHaveBeenCalledWith('u1', 'marine');
    const rows = Array.from(container.querySelectorAll('li a'));
    expect(rows.map((r) => r.getAttribute('href')?.replace('/?', '?'))).toEqual(['/w/marine?claim=b', '/w/marine?claim=a']); // next/link adds the trailing slash only under the app's trailingSlash config
    expect(rows[0].textContent).toContain('Beta Ltd');
  });

  it("lists the firm's claims for a team member", async () => {
    useAuthStore.setState({ user: { uid: 'staff1' } as never, activeWorkspaceUid: 'firm1' });
    list.mockResolvedValue([]);
    await render();
    expect(list).toHaveBeenCalledWith('firm1', 'marine');
  });

  it('waits for the workspace', async () => {
    useAuthStore.setState({ activeWorkspaceUid: null });
    await render();
    expect(container.textContent).toContain('Loading...');
    expect(list).not.toHaveBeenCalled();
  });

  it('shows an empty state when there are no claims', async () => {
    list.mockResolvedValue([]);
    await render();
    expect(container.textContent).toContain('No Marine claims yet');
  });

  it('not enabled shows a message with a link to Motor', async () => {
    useProfileStore.getState().updateProfile({ enabledDepartments: [] });
    await render();
    expect(container.textContent).toContain('Turn Marine on in Profile');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(list).not.toHaveBeenCalled();
  });

  it('not signed in redirects to /', async () => {
    useAuthStore.setState({ user: null, isAuthenticated: false, loading: false });
    await render();
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('dialog with empty insured name shows an error and does not create', async () => {
    list.mockResolvedValue([]);
    await render();
    const newBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('New claim'))!;
    await act(async () => { newBtn.click(); });
    const form = container.querySelector('form')!;
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('required');
    expect(create).not.toHaveBeenCalled();
  });

  it('a claim from another department is not found here', async () => {
    get.mockResolvedValueOnce({ ...claim('x', 'Other', 1), department: 'fire' });
    search.q = 'claim=x';
    await render();
    expect(container.textContent).toContain('This claim was not found');
  });

  it('reloads the list when ?claim= goes back to none', async () => {
    list.mockResolvedValue([]);
    await render();
    expect(list).toHaveBeenCalledTimes(1);
    search.q = 'claim=x';
    await render();
    expect(container.textContent).toContain('This claim was not found');
    search.q = '';
    await render();
    expect(list).toHaveBeenCalledTimes(2);
  });
});

vi.mock('@/components/tabs/InvoicesTab', () => ({
  InvoicesTab: ({ place }: { place: string }) => <p>invoices for {place}</p>,
}));

describe('Workspace invoices page', () => {
  it('tab=invoices renders the department invoices', async () => {
    rights.modules = ['motor', 'marine', 'invoicing'];
    search.q = 'tab=invoices';
    await render();
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(container.textContent).toContain('invoices for marine');
    expect(list).not.toHaveBeenCalled();
  });

  it('tab=invoices for staff without earnings shows the claims list, not invoices', async () => {
    rights.modules = ['motor', 'marine', 'invoicing'];
    rights.seesEarnings = false;
    useAuthStore.setState({ isTeamMember: true } as never);
    search.q = 'tab=invoices';
    list.mockResolvedValue([]);
    await render();
    expect(container.textContent).not.toContain('invoices for');
    expect(container.textContent).toContain('Marine claims');
    useAuthStore.setState({ isTeamMember: false } as never);
  });

  it('not allowed page links Back to Claims', async () => {
    useProfileStore.getState().updateProfile({ enabledDepartments: [] });
    await render();
    const a = container.querySelector('a')!;
    expect(a.textContent).toBe('Back to Claims');
    expect(a.getAttribute('href')).toBe('/');
  });
});

describe('Workspace shell', () => {
  it('renders the sidebar for the department on the list page', async () => {
    list.mockResolvedValue([]);
    await render();
    expect(container.querySelector('[data-testid="sidebar"]')?.getAttribute('data-current')).toBe('marine');
  });
});

describe('Workspace rights', () => {
  it('enabled but outside rights: not part of your plan, no list call', async () => {
    rights.modules = ['motor'];
    await render();
    expect(container.textContent).toContain('Marine is not part of your plan.');
    expect(list).not.toHaveBeenCalled();
  });

  it('outside the plan and never turned on: not part of your plan', async () => {
    rights.modules = ['motor'];
    useProfileStore.getState().updateProfile({ enabledDepartments: [] });
    await render();
    expect(container.textContent).toContain('Marine is not part of your plan.');
  });
  it('mounts Help & Guide on department pages, without motor-only actions (Important 5)', async () => {
    list.mockResolvedValue([]);
    useUIStore.setState({ activeTab: 'documents' }); // a motor tab with a "Next" step
    useUIStore.getState().setHelpDialogOpen(true);
    await render();
    expect(document.body.textContent).toContain('Help & Surveyor Guide');
    expect(document.body.textContent).not.toContain('Start Tour');
    expect(document.body.textContent).not.toContain('Next in workflow');
    await act(async () => { useUIStore.getState().setHelpDialogOpen(false); });
  });
});
