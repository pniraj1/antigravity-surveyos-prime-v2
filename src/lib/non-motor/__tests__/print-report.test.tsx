import { describe, it, expect } from 'vitest';
import { useProfileStore } from '@/stores/profile-store';
import { newClaimFromTemplate } from '@/lib/non-motor/templates';
import type { NonMotorClaim } from '@/types/non-motor';
import { reportHtml } from '../print-report';

// Automotive figures: gross 3,37,297 after the 10% adjustment, net 1,83,297 after a flat excess
const base = (): NonMotorClaim => {
  const c = newClaimFromTemplate('marine', { id: 'c1', ownerId: 'u1', insuredName: 'Acme Traders', insurerName: 'NIA', ourRef: 'R-1', now: 1 });
  return {
    ...c,
    lineItems: [{
      id: 'l1', particulars: 'Parts', uom: 'nos', claimedQty: 1, claimedRate: 400000, claimedAmount: null,
      assessedQty: 1, assessedRate: 306634, assessedAmount: null, remarks: '',
    }],
    chain: c.chain.map((s) => (s.kind === 'excess' ? { ...s, flat: 154000 } : s)),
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
