// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
const rights = vi.hoisted(() => ({ modules: ['motor', 'marine'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules }) }));

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useProfileStore } from '@/stores/profile-store';
import { DepartmentSwitch } from '../DepartmentSwitch';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const render = async () => {
  await act(async () => { root.render(<DepartmentSwitch current="motor" />); });
};

beforeEach(() => {
  rights.modules = ['motor', 'marine'];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('DepartmentSwitch', () => {
  it.each([[undefined], [[]]])('renders nothing for enabledDepartments %j', async (v) => {
    useProfileStore.getState().updateProfile({ enabledDepartments: v });
    await render();
    expect(container.innerHTML).toBe('');
  });

  it('renders Motor and Marine links with hrefs, current marked', async () => {
    useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
    await render();
    const links = Array.from(container.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href')?.replace(/(.)\/$/, '$1'))).toEqual(['/', '/w/marine']); // trailing slash comes from next config
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(['Motor', 'Marine']);
    expect(links[0].getAttribute('aria-current')).toBe('page');
    expect(links[1].getAttribute('aria-current')).toBeNull();
  });
});

describe('DepartmentSwitch rights', () => {
  it('no motor right: Motor link is omitted, the one department still shows', async () => {
    rights.modules = ['marine'];
    useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
    await render();
    expect(Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('aria-label'))).toEqual(['Marine']);
  });
  it('department outside rights is not linked', async () => {
    rights.modules = ['motor'];
    useProfileStore.getState().updateProfile({ enabledDepartments: ['marine'] });
    await render();
    expect(container.innerHTML).toBe('');
  });
});
