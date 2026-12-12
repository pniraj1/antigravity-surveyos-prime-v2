// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import { buildWordDocument } from '@/lib/reports/word-export';
import type { NonMotorClaim } from '@/types/non-motor';
import { downloadFeeBillWord, downloadReportWord } from '../word-download';

const saved: { blob: Blob; name: string }[] = [];
vi.mock('file-saver', () => ({ saveAs: (blob: Blob, name: string) => { saved.push({ blob, name }); } }));
beforeEach(() => { saved.length = 0; });

const profile = () => ({ ...useProfileStore.getState().profile, name: 'Test Surveyor', logoDataUrl: 'data:image/png;base64,AAAA' });

const claim = (): NonMotorClaim => {
  const c = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme / Traders', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  const [a, b, d, ...rest] = c.sections;
  return {
    ...c,
    sections: [
      { ...a, body: 'First line\nSecond line\n  spaced' },
      { ...b, body: '<p>Rich one</p><p></p><ul><li><p>bullet</p></li></ul><table><tbody><tr><td>cell</td></tr></tbody></table><p></p>', format: 'html' },
      { ...d, newPage: true, body: 'x' },
      ...rest,
    ],
  };
};

const open = async () => {
  const html = await saved[0].blob.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return { html, doc };
};
const byText = (doc: Document, sel: string, text: string) =>
  Array.from(doc.querySelectorAll<HTMLElement>(sel)).find((e) => e.textContent === text)!;

describe('Marine report in Word', () => {
  it('has the text, bordered cells, the ticked page break and the typed line breaks', async () => {
    downloadReportWord(claim(), profile());
    const { html } = await open();
    expect(saved[0].name).toBe('Acme - Traders-Marine-Survey-Report.doc');
    expect(html).toContain('Final Survey Report');
    expect(html).toMatch(/th, td \{[^}]*border: 0\.5pt solid/);
    expect(html.match(/<br clear=all style="page-break-before:always">/g)).toHaveLength(1);
    expect(html).toContain('First line<br>Second line<br>&nbsp;&nbsp;spaced');
    expect(html).not.toContain('<input');
  });

  it('keeps formatting: blank lines, no trailing blank, list indent, right-aligned money', async () => {
    downloadReportWord(claim(), profile());
    const { html, doc } = await open();
    const rich = doc.querySelector('.nm-rich')!;
    expect(rich.innerHTML).toContain('<p>&nbsp;</p>');
    expect(rich.lastElementChild!.tagName).toBe('TABLE');
    expect(html).toMatch(/ul, ol \{[^}]*margin-left/);
    expect(byText(doc, 'th', 'Amount (₹)').style.textAlign).toBe('right');
  });

  it('leaves the letterhead and signature unbordered, side by side rows as tables', async () => {
    downloadReportWord(claim(), profile());
    const { doc } = await open();
    const logo = doc.querySelector('img')!;
    expect(logo.getAttribute('height')).toBe('48');
    expect(logo.closest('td')!.getAttribute('style')).toContain('border: none');
    expect(byText(doc, 'td', 'Our Ref: R-1').getAttribute('style')).toContain('text-align: right');
    expect(doc.querySelector('.nm-sig table')!.getAttribute('align')).toBe('right');
  });
});

describe('Marine fee bill in Word', () => {
  it('has the total and puts each label beside its value', async () => {
    const c = claim();
    downloadFeeBillWord({ ...c, fee: { ...c.fee, visits: 1, conveyancePerVisit: 1200, photos: 20, photoRate: 10, misc: 300, gst: 'cgst-sgst' }, billTo: { office: 'Test Office', address: '', gstin: '' } }, profile());
    const { doc } = await open();
    expect(saved[0].name).toBe('Acme - Traders-Fee-Bill.doc');
    expect(byText(doc, 'td', '₹ 12,626').style.textAlign).toBe('right');
    expect(byText(doc, 'td', 'Claim No').nextElementSibling!.tagName).toBe('TD');
    expect(byText(doc, 'td', 'Basis').nextElementSibling!.getAttribute('colspan')).toBe('3');
    expect(byText(doc, 'td', 'IFSC:').nextElementSibling!.tagName).toBe('TD');
    expect(doc.querySelectorAll('dl, dt, dd')).toHaveLength(0);
    // Invoice To and Insured stay side by side
    const card = byText(doc, 'p', 'Invoice To').closest('td')!;
    expect(card.nextElementSibling!.textContent).toContain('Insured');
    expect(card.querySelector('div')!.getAttribute('style') ?? '').not.toContain('border');
  });
});

describe('Word file name', () => {
  it('names the claim\'s own department, and copes with no insured name', () => {
    downloadReportWord({ ...claim(), department: 'fire', insuredName: '' }, profile());
    expect(saved[0].name).toBe('Claim-Fire-Survey-Report.doc');
  });
});

describe('buildWordDocument extra CSS', () => {
  it('appends it, and changes nothing when absent', () => {
    expect(buildWordDocument('<p>x</p>', 't', '', '.z{}')).toContain('.z{}</style>');
    expect(buildWordDocument('<p>x</p>', 't', '', '')).toBe(buildWordDocument('<p>x</p>', 't'));
  });
});
