// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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

const extraProps: { onBillTo?: (b: unknown) => void; onSaveCharge?: (c: unknown) => void; assignSlot?: React.ReactNode; invoice?: InvoiceDoc } = {};
let current: NonMotorClaim;
function Harness({ initial, mode = 'edit' }: { initial: NonMotorClaim; mode?: 'edit' | 'print' }) {
  const [claim, setClaim] = useState(initial);
  current = claim;
  return <FeeBillPage claim={claim} profile={useProfileStore.getState().profile} mode={mode} onChange={setClaim} {...extraProps} />;
}
let mounts = 0;
const mount = async (c: NonMotorClaim, mode: 'edit' | 'print' = 'edit') => {
  await act(async () => { root.render(<Harness key={++mounts} initial={c} mode={mode} />); });
};
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const blur = async (el: Element) => { await act(async () => { el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }); };
const button = (text: string) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!;
const total = () => container.querySelector('[data-testid="fee-total"]')!.textContent;
const cells = (text: string) => Array.from(container.querySelectorAll('td')).filter((t) => t.textContent === text);
const setValue = async (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
};
const byLabel = (l: string) => container.querySelector(`[aria-label="${l}"]`) as HTMLInputElement | HTMLSelectElement;

beforeEach(() => { delete extraProps.onBillTo; delete extraProps.onSaveCharge; delete extraProps.assignSlot; delete extraProps.invoice; container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('FeeBillPage', () => {
  it('the gross on the bill follows a figure typed over the sum', async () => {
    await mount({ ...base(), department: 'fire', grossAfterStepId: null, totalOverrides: { assessed: 123456 } }, 'print');
    expect(container.querySelector('[data-testid="gross"]')!.textContent).toContain('1,23,456');
  });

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
    expect(Array.from(container.querySelectorAll('td')).filter((t) => !t.querySelector('select')).some((t) => /GST/.test(t.textContent ?? ''))).toBe(false);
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

  describe('one page', () => {
    it('has no Bill details card and shows every standard row at zero', async () => {
      await mount(base());
      expect(container.querySelector('[aria-label="Bill details"]')).toBeNull();
      for (const l of ['Visits', 'Conveyance per visit', 'Outstation km', 'Rate per km', 'Allowance days', 'Allowance per day', 'Photographs', 'Rate per photograph', 'Misc. charges', 'Fee override']) {
        expect(byLabel(l), l).not.toBeNull();
      }
    });
    it('typing a quantity in its row changes the total', async () => {
      await mount(base('none'));
      await setValue(byLabel('Outstation km') as HTMLInputElement, '10');
      expect(total()).toContain('10,870');
    });
    it('an added charge changes the total', async () => {
      await mount(base('none'));
      await click(button('+ Add charge'));
      await setValue(byLabel('Charge name') as HTMLInputElement, 'Lab');
      await setValue(byLabel('Charge amount') as HTMLInputElement, '1000');
      expect(total()).toContain('11,700');
      await click(byLabel('Remove charge'));
      expect(total()).toContain('10,700');
    });
    it('a deduction lowers the taxable value and so the GST', async () => {
      await mount(base('igst'));
      await click(button('+ Add deduction'));
      await setValue(byLabel('Deduction name') as HTMLInputElement, 'Advance');
      await setValue(byLabel('Deduction amount') as HTMLInputElement, '700');
      expect(cells('10,000')).toHaveLength(1);
      expect(cells('1,800')).toHaveLength(1);
      expect(total()).toContain('11,800');
    });
    it('choosing a saved charge name fills its amount, and leaving a filled row saves it', async () => {
      const onSaveCharge = vi.fn();
      extraProps.onSaveCharge = onSaveCharge;
      useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, savedFeeCharges: [{ label: 'Lab test', amount: 750 }] } });
      await mount(base('none'));
      await click(button('+ Add charge'));
      await setValue(byLabel('Charge name') as HTMLInputElement, 'lab test');
      expect((byLabel('Charge amount') as HTMLInputElement).value).toBe('750');
      await blur(byLabel('Charge amount'));
      expect(onSaveCharge).toHaveBeenCalledWith({ label: 'lab test', amount: 750 });
      useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, savedFeeCharges: undefined } });
    });
    it('does not save a blank charge row', async () => {
      const onSaveCharge = vi.fn();
      extraProps.onSaveCharge = onSaveCharge;
      await mount(base('none'));
      await click(button('+ Add charge'));
      await blur(byLabel('Charge name'));
      expect(onSaveCharge).not.toHaveBeenCalled();
    });
    it('Invoice To inputs call onBillTo', async () => {
      const onBillTo = vi.fn();
      extraProps.onBillTo = onBillTo;
      await mount(base());
      await setValue(byLabel('Office') as HTMLInputElement, 'IFFCO');
      expect(onBillTo).toHaveBeenLastCalledWith({ office: 'IFFCO', address: '', gstin: '' });
      await mount({ ...base(), billTo: { office: '', address: '', gstin: 'bad' } });
      expect(container.textContent).toContain("doesn't look right");
    });
    it('shows the assign slot in the Invoice No cell while there is no invoice', async () => {
      extraProps.assignSlot = <i data-testid="slot" />;
      useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, useInvoiceSeries: true } });
      await mount(base());
      expect(container.querySelector('[data-testid="slot"]')).not.toBeNull();
      useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, useInvoiceSeries: undefined } });
    });
    it('the note prints only when filled', async () => {
      const c = base();
      await mount(c, 'print');
      expect(container.textContent).not.toContain('Note:');
      await mount({ ...c, fee: { ...c.fee, note: '  Paid by cheque ' } }, 'print');
      expect(container.textContent).toContain('Note: Paid by cheque');
      await mount({ ...c, fee: { ...c.fee, note: '   ' } }, 'print');
      expect(container.textContent).not.toContain('Note:');
    });
    it('print mode shows extras, Less: deductions with a minus, and still has no controls', async () => {
      const c = base('none');
      await mount({ ...c, fee: { ...c.fee, extras: [{ label: 'Lab', amount: 1000 }], deductions: [{ label: 'Advance', amount: 700 }] } }, 'print');
      expect(container.textContent).toContain('Lab');
      expect(container.textContent).toContain('Less: Advance');
      expect(cells('− 700')).toHaveLength(1);
      expect(cells('11,000')).toHaveLength(1);
      expect(container.querySelectorAll('input, select, textarea, button, svg')).toHaveLength(0);
    });
  });

  describe('invoice layout', () => {
    const render = (c: NonMotorClaim, inv: InvoiceDoc | null) => feeBillHtml(c, useProfileStore.getState().profile, inv);
    const withHeader = (c: NonMotorClaim, key: string, value: string): NonMotorClaim =>
      ({ ...c, header: c.header.map((f) => (f.key === key ? { ...f, value } : f)) });

    it('prints DRAFT without an invoice', () => {
      expect(feeBillHtml(base(), { ...useProfileStore.getState().profile, useInvoiceSeries: true }, null)).toContain('DRAFT');
    });
    it('series off: Bill Ref is the invoice number, dated the report date, no DRAFT', () => {
      const html = render({ ...base(), reportDate: '2026-11-22' }, null);
      expect(html).toContain('Bill / Invoice No');
      expect(html).toContain('R-1');
      expect(html).toContain('22/11/2026');
      expect(html).not.toContain('DRAFT');
      expect(html).not.toContain('Date of Issue');
      expect(html).not.toContain('Bill Ref');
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

  describe('corrections on the bill', () => {
    const profile = () => useProfileStore.getState().profile;
    const series = (on?: boolean) => useProfileStore.setState({ profile: { ...profile(), useInvoiceSeries: on } });
    afterEach(() => series(undefined));
    const printed = () => feeBillHtml(current, profile());
    const input = (l: string) => byLabel(l) as HTMLInputElement;
    const reported = (): NonMotorClaim => {
      const c = base();
      const values: Record<string, string> = { claimNo: 'CL-77', certificatePolicyNo: 'POL-9', dateOfLoss: '2026-08-12', datePlaceOfSurvey: '2026-08-14' };
      return { ...c, reportDate: '2026-11-22', header: c.header.map((f) => (values[f.key] ? { ...f, value: values[f.key] } : f)) };
    };
    const hasUndefined = (v: unknown): boolean =>
      v === undefined || (typeof v === 'object' && v !== null && Object.values(v).some(hasUndefined));

    it('typing Bill / Invoice No writes Our Ref', async () => {
      await mount(base());
      await setValue(input('Bill / Invoice No'), 'B-42');
      expect(current.ourRef).toBe('B-42');
      expect(printed()).toContain('B-42');
    });

    it('blank number shows a hint on screen only', async () => {
      await mount({ ...base(), ourRef: '' });
      expect(container.textContent).toContain('Add your number');
      expect(printed()).not.toContain('Add your number');
    });

    it('bill-only corrections print and leave the report header alone', async () => {
      const c = reported();
      await mount(c);
      expect(input('Claim No').placeholder).toBe('CL-77');
      expect(input('Date of Loss').placeholder).toBe('12/08/2026');
      expect(input('Insured name').placeholder).toBe('Acme');
      await setValue(input('Claim No'), 'C-9');
      expect(printed()).toContain('C-9');
      expect(printed()).not.toContain('CL-77');
      expect(current.header).toEqual(c.header);
      await setValue(input('Claim No'), '');
      expect(current.fee.overrides ?? {}).not.toHaveProperty('claimNo');
      expect(printed()).toContain('CL-77');
    });

    it('every correction prints in place of the report value', async () => {
      await mount(reported());
      await setValue(input('Policy No'), 'P-NEW');
      await setValue(input('Date of Loss'), '01/02/2026');
      await setValue(input('Date of Survey'), '2026-03-04');
      await setValue(input('Insured name'), 'Beta Traders');
      const html = printed();
      for (const v of ['P-NEW', '01/02/2026', '04/03/2026', 'Beta Traders']) expect(html).toContain(v);
      for (const v of ['POL-9', '12/08/2026', '14/08/2026']) expect(html).not.toContain(v);
      expect(current.insuredName).toBe('Acme');
    });

    it('clearing any box leaves no undefined anywhere in the claim', async () => {
      await mount(reported());
      await click(button('+ Add charge'));
      await click(button('+ Add deduction'));
      const labels = ['Bill / Invoice No', 'Date', 'Claim No', 'Policy No', 'Date of Loss', 'Date of Survey', 'Insured name',
        'Insured contact person', 'Fee override', 'Visits', 'Conveyance per visit', 'Outstation km', 'Rate per km', 'Allowance days',
        'Allowance per day', 'Photographs', 'Rate per photograph', 'Misc. charges', 'Charge name', 'Charge amount', 'Deduction name', 'Deduction amount'];
      for (const l of labels) {
        await setValue(input(l), l === 'Date' ? '2026-12-01' : '5');
        await setValue(input(l), '');
        expect(hasUndefined(current), l).toBe(false);
      }
    }, 20_000); // 44 full re-renders of the bill; passes 5s only when the whole suite shares the CPU

    it('bill date defaults to the report date', async () => {
      await mount(reported());
      expect(input('Date').type).toBe('date');
      expect(input('Date').value).toBe('2026-11-22');
      expect(printed()).toContain('22/11/2026');
      await setValue(input('Date'), '2026-12-01');
      expect(printed()).toContain('01/12/2026');
      expect(current.reportDate).toBe('2026-11-22');
      await setValue(input('Date'), '');
      expect(current.fee).not.toHaveProperty('billDate');
      expect(printed()).toContain('22/11/2026');
    });

    it('series on: Bill Ref is typable and writes Our Ref', async () => {
      series(true);
      extraProps.invoice = { number: 'DIS/26-27/828', date: '2026-10-28', status: 'issued' } as InvoiceDoc;
      await mount(base());
      await setValue(input('Bill Ref'), 'B-43');
      expect(current.ourRef).toBe('B-43');
      expect(container.textContent).toContain('DIS/26-27/828');
      expect(container.textContent).toContain('28/10/2026');
      expect(byLabel('Invoice No')).toBeNull();
      expect(byLabel('Date of Issue')).toBeNull();
    });
  });
});
