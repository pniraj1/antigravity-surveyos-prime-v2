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

const base = (): NonMotorClaim =>
  newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 });

const TICK = 'Start new page before this section';

const print = (claim: NonMotorClaim) => {
  const doc = document.createElement('div');
  doc.innerHTML = renderToStaticMarkup(<ReportPage claim={claim} profile={useProfileStore.getState().profile} mode="print" />);
  return doc;
};

let container: HTMLDivElement;
let root: Root;
let current: NonMotorClaim;

function Harness({ initial }: { initial: NonMotorClaim }) {
  const [claim, setClaim] = useState(initial);
  current = claim;
  return <ReportPage claim={claim} profile={useProfileStore.getState().profile} mode="edit" onChange={setClaim} />;
}
const hasUndefined = (v: unknown): boolean =>
  v === undefined || (typeof v === 'object' && v !== null && Object.values(v).some(hasUndefined));

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('report page breaks', () => {
  it('ticking a section starts it on a new page in print, and the tick is not printed', async () => {
    await act(async () => { root.render(<Harness initial={base()} />); });
    const tick = () =>
      Array.from(container.querySelectorAll('label')).filter((l) => l.textContent === TICK)[1].querySelector('input')!;

    await act(async () => { tick().click(); });
    expect(current.sections[1].newPage).toBe(true);
    expect(tick().checked).toBe(true);

    const page = print(current);
    const broken = Array.from(page.querySelectorAll('section.break-before-page'));
    expect(broken.map((s) => s.querySelector('h2')!.textContent)).toEqual([`2. ${current.sections[1].title}`]);
    expect(page.textContent).not.toContain(TICK);
    expect(page.querySelector('input')).toBeNull();

    await act(async () => { tick().click(); });
    expect(print(current).querySelector('.break-before-page')).toBeNull();
    expect(hasUndefined(current)).toBe(false);
  }, 20_000); // mounts a text editor per section in jsdom; passes 5s only when the whole suite shares the CPU

  it('lets a long section run across pages, and marks the report and signature for print CSS', () => {
    const page = print(base());
    expect(page.querySelector('.break-inside-avoid-page')).toBeNull();
    expect(page.querySelector('article')!.classList.contains('nm-report')).toBe(true);
    expect(page.querySelector('article > .nm-sig')!.textContent).toContain('Licenced Surveyor');
  });
});
