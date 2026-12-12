// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const nav = vi.hoisted(() => ({ replace: vi.fn(), search: 'claim=c1' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => '/w/marine/',
}));
vi.mock('@/hooks/useRights', () => ({
  useRights: () => ({ modules: ['motor', 'marine', 'fire', 'invoicing'], seesEarnings: true, invoicing: true }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() } }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('@/lib/firebase/auth', () => ({ signOutUser: vi.fn(), signInWithGoogle: vi.fn() }));
vi.mock('../NotificationBell', () => ({ NotificationBell: () => null }));

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Sidebar } from '../sidebar';
import { useProfileStore } from '@/stores/profile-store';
import { useUIStore } from '@/stores/ui-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const buttons = () => Array.from(container.querySelectorAll('button'));
const find = (t: string) => buttons().find((b) => b.textContent?.trim() === t);

beforeEach(() => {
  nav.replace.mockClear();
  nav.search = 'claim=c1';
  useUIStore.getState().setSidebarMobileOpen(true);
  useProfileStore.getState().updateProfile({ enabledDepartments: ['marine', 'fire'], isAdmin: true });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('Claim Check nav item', () => {
  it('is in the Marine claim views and opens view=check', async () => {
    await act(async () => { root.render(<Sidebar current="marine" />); });
    await act(async () => { find('Claim Check')!.click(); });
    expect(nav.replace).toHaveBeenCalledWith('/w/marine/?claim=c1&view=check');
  });
  it('sits above Report and Fee bill', async () => {
    await act(async () => { root.render(<Sidebar current="marine" />); });
    const order = buttons().map((b) => b.textContent?.trim()).filter((t) => ['Claim Check', 'Report', 'Fee bill'].includes(t ?? ''));
    expect(order).toEqual(['Claim Check', 'Report', 'Fee bill']);
  });
  it('is marked current on ?view=check', async () => {
    nav.search = 'claim=c1&view=check';
    await act(async () => { root.render(<Sidebar current="marine" />); });
    expect(find('Claim Check')!.getAttribute('aria-current')).toBe('page');
    expect(find('Report')!.getAttribute('aria-current')).toBeNull();
  });
  it('is hidden from a non-admin', async () => {
    useProfileStore.getState().updateProfile({ isAdmin: false });
    nav.search = 'claim=c1&view=check';
    await act(async () => { root.render(<Sidebar current="marine" />); });
    expect(find('Claim Check')).toBeUndefined();
    expect(find('Report')!.getAttribute('aria-current')).toBe('page');
  });
  it('is not in Fire', async () => {
    await act(async () => { root.render(<Sidebar current="fire" />); });
    expect(find('Claim Check')).toBeUndefined();
  });
});
