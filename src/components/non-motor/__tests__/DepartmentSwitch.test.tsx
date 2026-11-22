// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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
