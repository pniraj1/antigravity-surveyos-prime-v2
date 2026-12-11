import { describe, it, expect, vi } from 'vitest';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import { reportHtml, whenStylesLoaded } from '../print-report';

// Automotive figures: gross 3,37,297 after the 10% adjustment, net 1,83,297 after a flat excess
const base = (): NonMotorClaim => {
  const c = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme Traders', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  return {
    ...c,
    lineItems: [{
      id: 'l1', particulars: 'Parts', uom: 'nos', claimedQty: 1, claimedRate: 400000, claimedAmount: null,
      assessedQty: 1, assessedRate: 306634, assessedAmount: null, remarks: '',
    }],
    chain: c.chain.map((s) => (s.kind === 'excess' ? { ...s, flat: 154000 } : s.kind === 'add-pct' ? { ...s, pct: 10 } : s)),
  };
};
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/'/g, '&#x27;');
const profile = () => useProfileStore.getState().profile;

describe('reportHtml', () => {
  it('prints the report with no form controls or icons', () => {
    const claim = base();
    const html = reportHtml(claim, profile());
    expect(html).toContain('Final Survey Report - Acme Traders');
    expect(html).toContain('Gross Assessed Loss');
    expect(html).toContain('3,37,297');
    expect(html).toContain('1,83,297');
    for (const s of claim.sections.filter((x) => x.included)) expect(html).toContain(esc(s.title));
    for (const tag of ['<input', '<button', '<svg', '<textarea', '<select']) expect(html).not.toContain(tag);
  });

  it("prints each step's own percentage and minimum, and escapes the title", () => {
    const c = base();
    const chain = c.chain.map((s) => (s.kind === 'excess' ? { ...s, flat: null, pct: 2, of: 'sumInsured' as const, min: 5000 } : s));
    const html = reportHtml({ ...c, chain, insuredName: 'A <b> & Co' }, profile());
    expect(html).toContain('Add: basis of valuation loading @ 10%');
    expect(html).toContain('Less: Excess @ 2% of sum insured, min ₹5,000');
    expect(html).toContain('Final Survey Report - A &lt;b&gt; &amp; Co');
  });

  it('omits a section with included:false', () => {
    const claim = base();
    const sections = claim.sections.map((s, i) => (i === 0 ? { ...s, title: 'Zzz Hidden Title', included: false } : s));
    expect(reportHtml({ ...claim, sections }, profile())).not.toContain('Zzz Hidden Title');
  });

  it('allows the signature img but still no svg, and injects headExtra', () => {
    const p = { ...profile(), signatureDataUrl: 'data:image/png;base64,AAAA' };
    const html = reportHtml(base(), p, '<style>.x{}</style>');
    expect(html).toContain('<img');
    expect(html).not.toContain('<svg');
    expect(html.indexOf('<style>.x{}</style>')).toBeLessThan(html.indexOf('</head>'));
  });
});

describe('reportHtml snapshot', () => {
  it('prints the marine report byte-for-byte as before (snapshot)', () => {
    expect(reportHtml(base(), profile())).toMatchSnapshot();
  });

  it('prints a marine report with filled section bodies and one section left out (snapshot)', () => {
    const c = base();
    const sections = c.sections.map((s, i) => ({ ...s, body: `Body text for ${s.title}.`, included: i !== 1 }));
    expect(reportHtml({ ...c, sections }, profile())).toMatchSnapshot();
  });
});

describe('reportHtml headExtra', () => {
  it('keeps $& sequences in headExtra unchanged', () => {
    expect(reportHtml(base(), profile(), '<style>a{content:"$&$1"}</style>')).toContain('<style>a{content:"$&$1"}</style>');
  });
});

describe('whenStylesLoaded', () => {
  const fakeLink = () => {
    const h: Record<string, () => void> = {};
    return { sheet: null, addEventListener: (e: string, f: () => void) => { h[e] = f; }, fire: (e: string) => h[e]() };
  };
  const docOf = (links: unknown[]) => ({ querySelectorAll: () => links }) as unknown as Document;

  it('resolves immediately with no pending links', async () => {
    await expect(whenStylesLoaded(docOf([{ sheet: {} }]), 5000)).resolves.toBeUndefined();
  });

  it('waits for every link to load or error', async () => {
    const a = fakeLink(), b = fakeLink();
    let done = false;
    void whenStylesLoaded(docOf([a, b]), 5000).then(() => { done = true; });
    a.fire('load');
    await Promise.resolve();
    expect(done).toBe(false);
    b.fire('error');
    await Promise.resolve();
    expect(done).toBe(true);
  });

  it('gives up after the timeout', async () => {
    vi.useFakeTimers();
    let done = false;
    void whenStylesLoaded(docOf([fakeLink()]), 5000).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(4999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    vi.useRealTimers();
  });
});
