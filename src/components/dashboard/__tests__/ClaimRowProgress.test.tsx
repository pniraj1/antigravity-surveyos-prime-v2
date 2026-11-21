// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import * as ReactDOMClient from 'react-dom/client';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

import { ClaimRowStage } from '../ClaimRowProgress';
import type { ClaimsListItem } from '../ClaimRowProgress';

const claim = (next: object) => ({ id: 'c1', next } as unknown as ClaimsListItem);

describe('ClaimRowStage', () => {
  let container: HTMLDivElement;
  let root: ReactDOMClient.Root;

  const render = (c: ClaimsListItem) => act(() => { root.render(<ClaimRowStage claim={c} />); });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = ReactDOMClient.createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows label, owner word and days', () => {
    render(claim({ label: 'Waiting: Final report', owner: 'garage', since: '2026-11-05', days: 4, urgency: 'ok' }));
    expect(container.textContent).toContain('Waiting: Final report');
    expect(container.textContent).toContain('Garage');
    expect(container.textContent).toContain('4 d');
  });

  it('overdue days use the danger colour', () => {
    render(claim({ label: 'x', owner: 'insurer', since: '2026-09-01', days: 70, urgency: 'overdue' }));
    const days = Array.from(container.querySelectorAll('span')).find((s) => s.textContent === '70 d')!;
    expect(days.getAttribute('style')).toContain('--color-status-danger');
  });

  it('held shows the note and no colour', () => {
    render(claim({ label: 'On hold: waiting for RC', owner: 'held', since: '2026-11-05', days: 2, urgency: 'ok' }));
    expect(container.textContent).toContain('On hold: waiting for RC');
    const days = Array.from(container.querySelectorAll('span')).find((s) => s.textContent === '2 d')!;
    expect(days.getAttribute('style') ?? '').not.toContain('--color-status');
  });
});
