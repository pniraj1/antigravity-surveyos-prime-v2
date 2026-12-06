// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  search: '' as string,
}));
const rights = vi.hoisted(() => ({ seesEarnings: true, modules: ['motor', 'marine', 'invoicing'] as string[] }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => '/w/marine/',
}));
vi.mock('@/hooks/useRights', () => ({
  useRights: () => ({ modules: rights.modules, seesEarnings: rights.seesEarnings, invoicing: true }),
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError, warning: vi.fn(), success: vi.fn() } }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Sidebar } from '../sidebar';
import { useUIStore } from '@/stores/ui-store';
import { useClaimStore } from '@/stores/claim-store';
import { useAuthStore } from '@/stores/auth-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const render = async (current?: 'marine') => {
  await act(async () => { root.render(<Sidebar current={current} />); });
};
const click = async (text: string) => {
  const el = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim().startsWith(text));
  if (!el) throw new Error(`no button ${text}`);
  await act(async () => { el.click(); });
};
const has = (text: string) =>
  Array.from(container.querySelectorAll('button')).some((b) => b.textContent?.trim().startsWith(text));

beforeEach(() => {
  nav.push.mockClear();
  toastError.mockClear();
  useUIStore.getState().setSidebarMobileOpen(true);
  useAuthStore.setState({ activeWorkspaceUid: null } as never);
  nav.replace.mockClear();
  nav.search = '';
  rights.seesEarnings = true;
  useUIStore.getState().setNonMotorDirty(false);
  useClaimStore.setState({
    currentClaim: { surveyType: 'Final', vehicle: { registrationNumber: 'MH12AB1234' } } as never,
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useClaimStore.setState({ currentClaim: null });
  vi.restoreAllMocks();
});

describe('Sidebar in a department', () => {
  it('hides motor claim groups and the motor claim badge', async () => {
    await render('marine');
    expect(has('Documents')).toBe(false);
    expect(container.textContent).not.toContain('MH12AB1234');
  });

  it('keeps the motor groups when current is omitted', async () => {
    await render();
    expect(has('Documents')).toBe(true);
    expect(container.textContent).toContain('MH12AB1234');
  });

  it('Invoices pushes /?tab=invoices', async () => {
    await render('marine');
    await click('Invoices');
    expect(nav.push).toHaveBeenCalledWith('/?tab=invoices');
  });

  it('Claims goes to /', async () => {
    await render('marine');
    await click('Claims');
    expect(nav.push).toHaveBeenCalledWith('/');
  });

  it('does not leave when dirty and the surveyor cancels', async () => {
    useUIStore.getState().setNonMotorDirty(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await render('marine');
    await click('Invoices');
    expect(confirm).toHaveBeenCalledWith('Changes are not saved yet. Leave anyway?');
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('shows This claim with Report and Fee bill, Fee bill replaces the view', async () => {
    nav.search = 'claim=c1';
    await render('marine');
    expect(has('Report')).toBe(true);
    await click('Fee bill');
    expect(nav.replace).toHaveBeenCalledWith('/w/marine/?claim=c1&view=fee');
  });

  it('hides Fee bill without seesEarnings', async () => {
    rights.seesEarnings = false;
    nav.search = 'claim=c1';
    await render('marine');
    expect(has('Report')).toBe(true);
    expect(has('Fee bill')).toBe(false);
  });

  it('has no This claim group without ?claim', async () => {
    await render('marine');
    expect(has('Report')).toBe(false);
  });

  it('closes the mobile drawer on department navigation', async () => {
    await render('marine');
    await click('Invoices');
    expect(useUIStore.getState().sidebarMobileOpen).toBe(false);
  });

  it('closes the drawer when switching Report / Fee bill', async () => {
    nav.search = 'claim=c1';
    await render('marine');
    await click('Fee bill');
    expect(useUIStore.getState().sidebarMobileOpen).toBe(false);
  });

  it('New claim without a workspace says why and opens no dialog', async () => {
    await render('marine');
    await click('New claim');
    expect(toastError).toHaveBeenCalledWith('Sign in to start a claim');
    expect(document.body.querySelector('form')).toBeNull();
  });

  it('renders the New claim dialog on document.body, outside the sidebar', async () => {
    useAuthStore.setState({ activeWorkspaceUid: 'u1' } as never);
    await render('marine');
    await click('New claim');
    const form = document.body.querySelector('form') as HTMLElement;
    expect(form).not.toBeNull();
    expect(form.closest('aside')).toBeNull();
    expect(form.closest('.fixed')?.parentElement).toBe(document.body);
  });

  it('New claim asks before leaving unsaved work and opens nothing on cancel', async () => {
    useAuthStore.setState({ activeWorkspaceUid: 'u1' } as never);
    useUIStore.getState().setNonMotorDirty(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await render('marine');
    await click('New claim');
    expect(confirm).toHaveBeenCalledWith('Changes are not saved yet. Leave anyway?');
    expect(document.body.querySelector('form')).toBeNull();
  });

  it('highlights Report when ?view=fee but Fee bill is hidden', async () => {
    rights.seesEarnings = false;
    nav.search = 'claim=c1&view=fee';
    await render('marine');
    const report = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Report')!;
    expect(report.getAttribute('aria-current')).toBe('page');
  });
});
