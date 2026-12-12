// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import { ReportPage } from '../ReportPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TICK = 'Let Claim Check draft this';
const admin = (isAdmin: boolean) => ({ ...useProfileStore.getState().profile, isAdmin });

const base = (): NonMotorClaim => {
  const c = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  return { ...c, sections: [...c.sections, { key: 'custom-1', title: 'Extra', body: '', included: true, money: false }] };
};

let container: HTMLDivElement;
let root: Root;
let current: NonMotorClaim;

function Harness({ isAdmin }: { isAdmin: boolean }) {
  const [claim, setClaim] = useState(base);
  current = claim;
  return <ReportPage claim={claim} profile={admin(isAdmin)} mode="edit" onChange={setClaim} />;
}
const hasUndefined = (v: unknown): boolean =>
  v === undefined || (typeof v === 'object' && v !== null && Object.values(v).some(hasUndefined));
const ticks = () => Array.from(container.querySelectorAll('label')).filter((l) => l.textContent === TICK);

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('the Claim Check tick on added sections', () => {
  it('shows once, off, on the added section only; toggling leaves no undefined and it is not printed', async () => {
    await act(async () => { root.render(<Harness isAdmin />); });
    expect(ticks()).toHaveLength(1);
    const box = () => ticks()[0].querySelector('input')!;
    expect(box().checked).toBe(false);

    await act(async () => { box().click(); });
    expect(current.sections.at(-1)!.draft).toBe(true);
    expect(box().checked).toBe(true);
    expect(renderToStaticMarkup(<ReportPage claim={current} profile={admin(true)} mode="print" />)).not.toContain(TICK);

    await act(async () => { box().click(); });
    expect(current.sections.at(-1)!.draft).toBe(false);
    expect(hasUndefined(current)).toBe(false);
  });
  it('is not offered to someone without Claim Check', async () => {
    await act(async () => { root.render(<Harness isAdmin={false} />); });
    expect(ticks()).toHaveLength(0);
  });
});
