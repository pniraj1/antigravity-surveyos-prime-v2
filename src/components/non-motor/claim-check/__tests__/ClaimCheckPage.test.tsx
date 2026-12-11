// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { ClaimCheckRun } from '@/lib/non-motor/claim-check/types';

const repo = vi.hoisted(() => ({ save: vi.fn(), latest: vi.fn(), emit: null as unknown }));
vi.mock('@/lib/non-motor/claim-check/repo', () => ({
  saveClaimCheck: (...a: unknown[]) => repo.save(...a),
  latestClaimCheck: (...a: unknown[]) => repo.latest(...a),
}));
vi.mock('../GuidedSteps', () => ({
  GuidedSteps: ({ onRun }: { onRun: (r: unknown) => void }) => (
    <button type="button" onClick={() => onRun(repo.emit)}>guided steps</button>
  ),
}));

import { ClaimCheckPage } from '../ClaimCheckPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const run = (id: string, createdAt: number, doubt: string): ClaimCheckRun => ({
  id, createdAt, facts: [], questions: [], suggestion: null, drafts: [],
  doubts: [{ n: 1, text: doubt, factIds: [], done: false, note: '' }],
});
const claim = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'o1', insuredName: 'T', insurerName: 'A', ourRef: 'R', now: 1 });

let container: HTMLDivElement;
let root: Root;
const mount = async () => { await act(async () => { root.render(<ClaimCheckPage uid="u1" claim={claim} setClaim={vi.fn()} />); }); };

beforeEach(() => {
  localStorage.setItem('claimCheckNoticeAccepted', 'true');
  repo.save.mockReset().mockResolvedValue(undefined);
  repo.latest.mockReset().mockResolvedValue(null);
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); localStorage.clear(); });

describe('ClaimCheckPage', () => {
  it('shows the guided steps when there is no run', async () => {
    await mount();
    expect(container.textContent).toContain('guided steps');
  });

  it('shows the loaded run, then only the newest run after a new check, which is saved', async () => {
    repo.latest.mockResolvedValue(run('old', 1, 'Old doubt'));
    await mount();
    expect(container.textContent).toContain('Old doubt');
    expect(repo.latest).toHaveBeenCalledWith('u1', 'c1');
    const again = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Run again')!;
    await act(async () => { again.click(); });
    repo.emit = run('new', 2, 'Newest doubt');
    await act(async () => { Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'guided steps')!.click(); });
    expect(container.textContent).toContain('Newest doubt');
    expect(container.textContent).not.toContain('Old doubt');
    expect(repo.save.mock.calls[0][1]).toBe('c1');
    expect(repo.save.mock.calls[0][2].id).toBe('new');
  });

  it('a failing load shows a status message and the guided steps', async () => {
    repo.latest.mockRejectedValue(new Error('offline'));
    await mount();
    const msgs = Array.from(container.querySelectorAll('[role="status"]')).map((e) => e.textContent);
    expect(msgs.some((m) => m?.includes('Could not load'))).toBe(true);
    expect(container.textContent).toContain('guided steps');
  });

  it('switching claims shows the new claim run and saves under the new claim id', async () => {
    const claimB = { ...claim, id: 'c2' };
    repo.latest.mockImplementation(async (_u: string, id: string) => (id === 'c1' ? run('a', 1, 'Doubt A') : run('b', 2, 'Doubt B')));
    await mount();
    expect(container.textContent).toContain('Doubt A');
    await act(async () => { root.render(<ClaimCheckPage uid="u1" claim={claimB} setClaim={vi.fn()} />); });
    expect(container.textContent).toContain('Doubt B');
    expect(container.textContent).not.toContain('Doubt A');
    await act(async () => { container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(); });
    expect(repo.save.mock.calls[0][1]).toBe('c2');
    expect(repo.save.mock.calls[0][2].id).toBe('b');
  });

  it('Run again shows the steps again', async () => {
    repo.latest.mockResolvedValue(run('new', 2, 'Newest doubt'));
    await mount();
    const again = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Run again')!;
    await act(async () => { again.click(); });
    expect(container.textContent).toContain('guided steps');
  });

  it('a tick saves the run through saveClaimCheck', async () => {
    repo.latest.mockResolvedValue(run('new', 2, 'Newest doubt'));
    await mount();
    await act(async () => { container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(); });
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(repo.save.mock.calls[0][2].doubts[0].done).toBe(true);
  });

  it('a failing save shows a status message and does not throw', async () => {
    repo.latest.mockResolvedValue(run('new', 2, 'Newest doubt'));
    repo.save.mockRejectedValue(new Error('offline'));
    await mount();
    await act(async () => { container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(); });
    const msgs = Array.from(container.querySelectorAll('[role="status"]')).map((e) => e.textContent);
    expect(msgs.some((m) => m?.includes('Could not save'))).toBe(true);
  });
});

describe('ClaimCheckPage back to last check', () => {
  const btnText = (t: string) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === t);
  it('Run again offers Back to last check, which restores the review without saving', async () => {
    repo.latest.mockResolvedValue(run('r', 2, 'Kept doubt'));
    await mount();
    await act(async () => { btnText('Run again')!.click(); });
    expect(container.textContent).toContain('guided steps');
    await act(async () => { btnText('Back to last check')!.click(); });
    expect(container.textContent).toContain('Kept doubt');
    expect(btnText('Back to last check')).toBeUndefined();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('no Back button on first visit with no saved run', async () => {
    await mount();
    expect(btnText('Back to last check')).toBeUndefined();
  });
});
