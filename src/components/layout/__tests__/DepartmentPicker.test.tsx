// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
const rights = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useProfileStore } from '@/stores/profile-store';
import { useUIStore } from '@/stores/ui-store';
import { DepartmentPicker } from '../DepartmentPicker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const render = async (onBeforeLeave?: () => boolean) => {
  await act(async () => { root.render(<DepartmentPicker current="motor" onBeforeLeave={onBeforeLeave} />); });
};
const button = () => container.querySelector('button') as HTMLButtonElement;

beforeEach(() => {
  rights.modules = ['motor', 'marine'];
  useUIStore.setState({ lastPlace: 'motor' });
  useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('DepartmentPicker', () => {
  it('renders nothing for motor-only surveyors', async () => {
    useProfileStore.getState().updateProfile({ enabledDepartments: [] });
    await render();
    expect(container.innerHTML).toBe('');
  });

  it('button shows the current label, collapsed by default', async () => {
    await render();
    expect(button().textContent).toContain('Motor');
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('opens a list of links with the current one marked', async () => {
    await render();
    await act(async () => { button().click(); });
    expect(button().getAttribute('aria-expanded')).toBe('true');
    const links = Array.from(container.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/', '/', '/w/marine/']);
    expect(links.map((a) => a.textContent)).toEqual(['All departments', 'Motor', 'Marine']);
    expect(links[0].getAttribute('aria-current')).toBeNull();
    expect(links[1].getAttribute('aria-current')).toBe('page');
    expect(links[2].getAttribute('aria-current')).toBeNull();
    expect(container.querySelector('[role="menu"]')).toBeNull();
  });

  it('choosing Marine stores it as the last place', async () => {
    await render();
    await act(async () => { button().click(); });
    const marine = container.querySelectorAll('a')[2];
    await act(async () => { marine.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
    expect(useUIStore.getState().lastPlace).toBe('marine');
  });

  it('on / the button shows All departments when that is the stored place', async () => {
    useUIStore.setState({ lastPlace: 'all' });
    await render();
    expect(button().textContent).toContain('All departments');
  });

  it('Escape closes the list and focuses the button', async () => {
    await render();
    await act(async () => { button().click(); });
    const link = container.querySelector('a') as HTMLAnchorElement;
    link.focus();
    await act(async () => {
      link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button());
  });

  it('onBeforeLeave returning false prevents navigation', async () => {
    await render(() => false);
    await act(async () => { button().click(); });
    const link = container.querySelectorAll('a')[2];
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    await act(async () => { link.dispatchEvent(ev); });
    expect(ev.defaultPrevented).toBe(true);
  });
  it('shows the way back on / for a one-department person without motor (Important 4)', async () => {
    rights.modules = ['marine'];
    await render();
    await act(async () => { button().click(); });
    const links = Array.from(container.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/w/marine/']);
  });

  it('stays hidden for a one-department person on their department page', async () => {
    rights.modules = ['marine'];
    await act(async () => { root.render(<DepartmentPicker current="marine" />); });
    expect(container.innerHTML).toBe('');
  });

  it('choosing a place closes the phone drawer (Minor 3)', async () => {
    useUIStore.getState().setSidebarMobileOpen(true);
    await render();
    await act(async () => { button().click(); });
    const marine = container.querySelectorAll('a')[2];
    await act(async () => { marine.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
    expect(useUIStore.getState().sidebarMobileOpen).toBe(false);
  });

  it('on / a department last place reads as All departments (Minor 5)', async () => {
    useUIStore.setState({ lastPlace: 'marine' });
    await render();
    expect(button().textContent).toContain('All departments');
  });

  it('without motor, one department, current motor: reads All departments', async () => {
    rights.modules = ['marine'];
    await render();
    expect(button().getAttribute('aria-label')).toBe('Department: All departments');
  });

  it('without motor, a stale lastPlace motor does not read as Motor', async () => {
    rights.modules = ['marine', 'fire'];
    useProfileStore.getState().updateProfile({ enabledDepartments: ['marine', 'fire'] });
    useUIStore.setState({ lastPlace: 'motor' });
    await render();
    expect(button().getAttribute('aria-label')).toBe('Department: All departments');
  });

  it('button name says Department in both states (Minor 11)', async () => {
    await render();
    expect(button().getAttribute('aria-label')).toBe('Department: Motor');
    useUIStore.setState({ sidebarCollapsed: true });
    await render();
    expect(button().getAttribute('aria-label')).toBe('Department: Motor');
    useUIStore.setState({ sidebarCollapsed: false });
  });
});
