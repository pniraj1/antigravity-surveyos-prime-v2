// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const list = vi.fn();
vi.mock('@/lib/non-motor/repo', () => ({ listNonMotorClaims: (...a: unknown[]) => list(...a) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import { OtherDepartmentsList } from '../OtherDepartmentsList';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const claim = (id: string, insuredName: string, updatedAt: number, department: string) => ({
  id, insuredName, insurerName: 'NIA', ourRef: 'R-' + id, ending: 'open', updatedAt, department,
});
const render = async (departments: ('marine' | 'fire')[]) => {
  await act(async () => { root.render(<OtherDepartmentsList uid="u1" departments={departments} />); });
};

beforeEach(() => {
  vi.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('OtherDepartmentsList', () => {
  it('merges departments newest first and links to the claim', async () => {
    list.mockImplementation((_u: string, d: string) =>
      Promise.resolve(d === 'marine' ? [claim('m1', 'Marine Co', 1, 'marine')] : [claim('f1', 'Fire Co', 2, 'fire')]));
    await render(['marine', 'fire']);
    const links = Array.from(container.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/w/fire/?claim=f1', '/w/marine/?claim=m1']);
    expect(links[0].textContent).toContain('Fire Co');
  });

  it('a failed department shows a message; Retry reloads only it', async () => {
    let fireFails = true;
    list.mockImplementation((_u: string, d: string) => {
      if (d === 'marine') return Promise.resolve([claim('m1', 'Marine Co', 1, 'marine')]);
      return fireFails ? Promise.reject(new Error('x')) : Promise.resolve([claim('f1', 'Fire Co', 2, 'fire')]);
    });
    await render(['marine', 'fire']);
    expect(container.textContent).toContain('Could not load Fire claims.');
    expect(container.textContent).toContain('Marine Co');
    fireFails = false;
    list.mockClear();
    await act(async () => { (container.querySelector('button') as HTMLButtonElement).click(); });
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledWith('u1', 'fire');
    expect(container.textContent).not.toContain('Could not load');
    expect(container.textContent).toContain('Fire Co');
    expect(container.textContent).toContain('Marine Co');
  });

  it('renders nothing without departments', async () => {
    await render([]);
    expect(container.innerHTML).toBe('');
  });
  it('says so when every department loaded empty (Minor 8)', async () => {
    list.mockResolvedValue([]);
    await render(['marine', 'fire']);
    expect(container.textContent).toContain('No claims in other departments yet.');
  });

  it('drops answers for the previous firm when uid changes (Minor 7)', async () => {
    let answerOld!: (v: unknown) => void;
    list.mockImplementation((u: string) =>
      u === 'u1' ? new Promise((r) => { answerOld = r; }) : Promise.resolve([claim('n1', 'New Firm Co', 1, 'marine')]));
    await render(['marine']);
    await act(async () => { root.render(<OtherDepartmentsList uid="u2" departments={['marine']} />); });
    await act(async () => { answerOld([claim('o1', 'Old Firm Co', 2, 'marine')]); });
    expect(container.textContent).toContain('New Firm Co');
    expect(container.textContent).not.toContain('Old Firm Co');
  });
});
