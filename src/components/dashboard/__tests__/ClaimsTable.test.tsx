// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import * as ReactDOMClient from 'react-dom/client';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/lib/storage/indexeddb', () => ({ getClaim: vi.fn(), saveClaim: vi.fn() }));
vi.mock('@/lib/drive/scan-status-sync', () => ({ setCompletedInScan: vi.fn() }));
vi.mock('@/lib/claims/dispatch', async (orig) => ({
  ...(await orig<typeof import('@/lib/claims/dispatch')>()),
  applyToClaims: vi.fn(async () => 1),
}));

import { ClaimsTable } from '../ClaimsTable';
import type { ClaimsListItem } from '../ClaimRowProgress';

const row = (id: string, owner: string, days: number, extra: object = {}) => ({
  id, vehicleNo: `V-${id}`, insuredName: 'Insured', insurerName: 'Insurer', reportNo: `R-${id}`,
  isActive: true, isCompleted: owner === 'done', feePaid: true, feeTotal: 0, updatedAt: '2026-11-01T00:00:00Z',
  next: { label: owner === 'you' ? 'Survey report due' : 'x', owner, since: '2026-11-01', days, urgency: 'ok' },
  ...extra,
} as unknown as ClaimsListItem);

describe('ClaimsTable', () => {
  let container: HTMLDivElement;
  let root: ReactDOMClient.Root;
  const openClaim = vi.fn();
  const render = (claims: ClaimsListItem[], props: Partial<React.ComponentProps<typeof ClaimsTable>> = {}) =>
    act(() => {
      root.render(<ClaimsTable displayClaims={claims} viewAsSurveyor={null} openClaim={openClaim} archived={false}
        isTeamMember={false} hideFees={false} onArchive={vi.fn()} onDelete={vi.fn()} {...props} />);
    });
  const rowIds = () => Array.from(container.querySelectorAll('[data-claim-id]')).map((r) => r.getAttribute('data-claim-id'));

  beforeEach(() => {
    openClaim.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = ReactDOMClient.createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  it('groups rows by owner in fixed order, oldest first', () => {
    render([row('d', 'done', 1), row('g', 'garage', 2), row('y1', 'you', 1), row('i', 'insurer', 5), row('h', 'held', 3), row('y2', 'you', 9)]);
    expect(rowIds()).toEqual(['y2', 'y1', 'g', 'i', 'h', 'd']);
    const heads = Array.from(container.querySelectorAll('h3')).map((h) => h.textContent);
    expect(heads).toEqual(['On you', 'Waiting on garage', 'Waiting on insurer', 'On hold', 'Closed']);
  });

  it('Overdue chip shows only overdue rows', () => {
    render([row('a', 'you', 9, { next: { label: 'Survey report due', owner: 'you', since: '', days: 9, urgency: 'overdue' } }), row('b', 'you', 1)]);
    const chip = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.startsWith('Overdue'))!;
    act(() => chip.click());
    expect(rowIds()).toEqual(['a']);
    act(() => chip.click());
    expect(rowIds()).toEqual(['a', 'b']);
  });

  it('checkbox only on Send to insurer rows', () => {
    render([row('s', 'you', 1, { next: { label: 'Send to insurer', owner: 'you', since: '', days: 1, urgency: 'ok' } }), row('o', 'you', 2)]);
    const boxes = container.querySelectorAll('input[aria-label="Select claim"]');
    expect(boxes).toHaveLength(1);
    expect(boxes[0].closest('[data-claim-id]')!.getAttribute('data-claim-id')).toBe('s');
  });

  it('a selected row hidden by a chip is not batched', () => {
    render([row('s', 'you', 1, { next: { label: 'Send to insurer', owner: 'you', since: '', days: 1, urgency: 'ok' } }), row('g', 'garage', 2)]);
    act(() => (container.querySelector('input[aria-label="Select claim"]') as HTMLInputElement).click());
    expect(container.textContent).toContain('1 selected');
    const chip = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.startsWith('Garage'))!;
    act(() => chip.click());
    expect(container.textContent).not.toContain('selected');
  });

  it('menu stays open after a courier date is entered', () => {
    render([row('a', 'you', 1)]);
    const details = container.querySelector('details') as HTMLDetailsElement;
    act(() => { details.open = true; });
    const input = container.querySelector('input[aria-label="Couriered on"]') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => { setter.call(input, '2026-11-01'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(details.open).toBe(true);
  });

  it('menu click does not open the claim', () => {
    render([row('a', 'you', 1)]);
    act(() => (container.querySelector('summary') as HTMLElement).click());
    expect(openClaim).not.toHaveBeenCalled();
    act(() => (container.querySelector('[data-claim-id]') as HTMLElement).click());
    expect(openClaim).toHaveBeenCalledWith('a');
  });

  it('long report number is not truncated away: full text in title', () => {
    const long = 'NIA/MOTOR/2026/OD/0000123456789/FINAL';
    render([row('a', 'you', 1, { reportNo: long })]);
    expect(container.querySelector(`[title*="${long}"]`)).not.toBeNull();
  });
});
