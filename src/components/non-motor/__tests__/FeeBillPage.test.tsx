// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import type { InvoiceDoc } from '@/types/invoice';
import { feeBillHtml } from '@/lib/non-motor/print-fee-bill';
import { FeeBillPage } from '../FeeBillPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const base = (gst: 'igst' | 'cgst-sgst' | 'none' = 'cgst-sgst'): NonMotorClaim => {
  const c = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  return { ...c, fee: { ...c.fee, visits: 1, conveyancePerVisit: 1200, travelKm: 0, daDays: 0, photos: 20, photoRate: 10, misc: 300, gst, feeOverride: null } };
};

function Harness({ initial, mode = 'edit' }: { initial: NonMotorClaim; mode?: 'edit' | 'print' }) {
  const [claim, setClaim] = useState(initial);
  return <FeeBillPage claim={claim} profile={useProfileStore.getState().profile} mode={mode} onChange={setClaim} />;
}
const mount = async (c: NonMotorClaim, mode: 'edit' | 'print' = 'edit') => {
  await act(async () => { root.render(<Harness initial={c} mode={mode} />); });
};
const cells = (text: string) => Array.from(container.querySelectorAll('td')).filter((t) => t.textContent === text);
const setValue = async (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
};
const byLabel = (l: string) => container.querySelector(`[aria-label="${l}"]`) as HTMLInputElement | HTMLSelectElement;

beforeEach(() => { container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('FeeBillPage', () => {
  it('Marine with CGST+SGST shows 10,700, two 963 and total 12,626', async () => {
    await mount(base());
    expect(cells('10,700')).toHaveLength(1);
    expect(cells('963')).toHaveLength(2);
    expect(container.querySelector('[data-testid="fee-total"]')!.textContent).toContain('12,626');
    expect(container.textContent).toContain('Professional Fee Bill');
  });

  it('IGST shows one 1,926 line', async () => {
    await mount(base('igst'));
    expect(cells('1,926')).toHaveLength(1);
    expect(cells('963')).toHaveLength(0);
  });

  it('switching GST in the select changes the tax lines', async () => {
    await mount(base('igst'));
    await setValue(byLabel('GST type') as HTMLSelectElement, 'cgst-sgst');
    expect(cells('963')).toHaveLength(2);
  });

  it('fee override of 5,000 replaces 9,000', async () => {
    await mount(base());
    await setValue(byLabel('Fee override') as HTMLInputElement, '5000');
    expect(cells('5,000')).toHaveLength(1);
    expect(cells('9,000')).toHaveLength(0);
  });

  it('No GST has no tax lines and total equals sub total', async () => {
    await mount(base('none'));
    expect(Array.from(container.querySelectorAll('td')).some((t) => /GST/.test(t.textContent ?? ''))).toBe(false);
    expect(container.querySelector('[data-testid="fee-total"]')!.textContent).toContain('10,700');
  });

  it('fee override 0 keeps a zero professional-fee line', async () => {
    await mount(base());
    await setValue(byLabel('Fee override') as HTMLInputElement, '0');
    expect(container.textContent).toContain('Professional fees');
    expect(container.textContent).not.toContain('Photographs (0');
  });

  it('prints claim no, policy no, amount in words and payment details', async () => {
    const c = base();
    const header = c.header.map((f) => (f.key === 'claimNo' ? { ...f, value: 'CL-77' } : f.key === 'certificatePolicyNo' ? { ...f, value: 'POL-9' } : f));
    await mount({ ...c, header, reportDate: '2026-11-22' }, 'print');
    const t = container.textContent!;
    expect(t).toContain('CL-77');
    expect(t).toContain('POL-9');
    expect(t).toMatch(/RUPEES .* ONLY/);
    expect(t).toContain('Payment Details');
    expect(t).toContain('PAN:');
  });

  it('print mode has no inputs and prints SAC 997162', async () => {
    await mount(base(), 'print');
    expect(container.querySelectorAll('input, select, button, svg')).toHaveLength(0);
    expect(container.textContent).toContain('SAC 997162');
  });

  describe('invoice layout', () => {
    const render = (c: NonMotorClaim, inv: InvoiceDoc | null) => feeBillHtml(c, useProfileStore.getState().profile, inv);
    const withHeader = (c: NonMotorClaim, key: string, value: string): NonMotorClaim =>
      ({ ...c, header: c.header.map((f) => (f.key === key ? { ...f, value } : f)) });

    it('prints DRAFT without an invoice', () => {
      expect(render(base(), null)).toContain('DRAFT');
    });
    it('prints the invoice number, date and bill-to', () => {
      const html = render({ ...base(), billTo: { office: 'IFFCO TOKIO, Vadodara', address: 'Gotri Road, Vadodara 390021', gstin: '24AAACI7573H1ZI' } },
        { number: 'DIS/26-27/828', date: '2026-10-28', status: 'issued' } as InvoiceDoc);
      expect(html).toContain('Professional Fee Bill Cum Advance Receipt');
      expect(html).toContain('DIS/26-27/828');
      expect(html).toContain('28/10/2026');
      expect(html).toContain('24AAACI7573H1ZI');
      expect(html).not.toContain('DRAFT');
    });
    it('prints date of loss and survey from the header', () => {
      const c = withHeader(withHeader(base(), 'dateOfLoss', '2026-08-12'), 'datePlaceOfSurvey', '2026-08-14');
      const html = render(c, null);
      expect(html).toContain('12/08/2026');
      expect(html).toContain('14/08/2026');
    });
    it('prints insured contact and escapes bill-to text', () => {
      const html = render({ ...base(), insuredContact: 'Mr Rao', billTo: { office: 'A <b>&</b> Co', address: '', gstin: '' } }, null);
      expect(html).toContain('Contact Person: Mr Rao');
      expect(html).toContain('A &lt;b&gt;&amp;&lt;/b&gt; Co');
    });
  });
});
