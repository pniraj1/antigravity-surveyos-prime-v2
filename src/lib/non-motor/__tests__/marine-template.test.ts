import { describe, it, expect } from 'vitest';
import { MARINE_TEMPLATE } from '../templates/marine';
import { templateFor, newClaimFromTemplate } from '../templates';
import { DEFAULT_FEE_INPUT } from '../fee-bill';

const init = { id: 'c1', ownerId: 'u1', insuredName: 'A', insurerName: 'B', ourRef: 'R1', now: 1000 };

describe('MARINE_TEMPLATE header', () => {
  it('locked labels match the pinned list in order', () => {
    const locked = MARINE_TEMPLATE.header.filter((f) => f.locked).map((f) => f.label);
    expect(locked).toEqual([
      'Claim No', 'Instructions', 'Certificate / Policy No', 'Policy Period', 'Insurers', 'Insured',
      'Consignor', 'Consignee', 'Mode of Transit / Conveyance', 'Packing Details', 'Sum Insured',
      'Deductibles', 'Basis of Valuation', 'Risk Covered', 'Invoice Particulars', 'Incoterms',
      'Invoice Value', 'Transportation Details', 'Goods Consigned', 'Date of Dispatch',
      'Date of Delivery', 'Date of Loss', 'Date & Place of Survey',
    ]);
  });

  it('optional labels are unlocked and in order', () => {
    const optional = MARINE_TEMPLATE.header.filter((f) => !f.locked).map((f) => f.label);
    expect(optional).toEqual([
      'Relevant Section (R4)', 'Per Sending / Per Location Limit', 'Voyage', 'Location of Loss',
    ]);
  });

  it('has no hypothecation, occupancy or risk location fields', () => {
    for (const f of MARINE_TEMPLATE.header) {
      expect(f.label).not.toMatch(/hypothecation|occupancy|risk location/i);
    }
  });

  it('has unique keys and empty values', () => {
    const keys = MARINE_TEMPLATE.header.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(MARINE_TEMPLATE.header.every((f) => f.value === '')).toBe(true);
  });
});

describe('MARINE_TEMPLATE sections', () => {
  it('has the 16 pinned sections in order', () => {
    expect(MARINE_TEMPLATE.sections.map((s) => s.title)).toEqual([
      'Nature of Packing', 'Packing Condition at Survey', 'Adequacy of Packing',
      'Nature & Extent of Damage', 'Nature of Receipt Given to Carriers', 'Claim Against Carriers',
      'Supposed Cause', 'Schedule & Circumstances of Loss', 'Course of Action / Observations & Verifications',
      "Insured's Claim", 'Salvage', 'Excess', 'Assessment of Loss', 'Liability Under Policy',
      'Results & Recommendation', 'Enclosures',
    ]);
  });

  it('marks exactly the starred sections as money', () => {
    const money = MARINE_TEMPLATE.sections.filter((s) => s.money).map((s) => s.title);
    expect(money).toEqual(["Insured's Claim", 'Salvage', 'Excess', 'Assessment of Loss', 'Liability Under Policy']);
  });

  it('has no adequacy-of-sum-insured or depreciation section', () => {
    for (const s of MARINE_TEMPLATE.sections) {
      expect(s.title).not.toMatch(/adequacy of sum insured|depreciation/i);
    }
  });

  it('includes every section with an empty body except Results & Recommendation', () => {
    for (const s of MARINE_TEMPLATE.sections) {
      expect(s.included).toBe(true);
      if (s.title === 'Results & Recommendation') {
        expect(s.body).toBe('This report is issued without prejudice.');
      } else {
        expect(s.body).toBe('');
      }
    }
  });

  it('has unique keys', () => {
    const keys = MARINE_TEMPLATE.sections.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('MARINE_TEMPLATE chain and checklist', () => {
  it('has the pinned chain steps and grossAfterStepId points at one of them', () => {
    expect(MARINE_TEMPLATE.chain).toEqual([
      { id: 'bov', kind: 'add-pct', label: 'Add: basis of valuation loading', pct: 0, reason: '' },
      { id: 'salvage', kind: 'deduct-amount', label: 'Less: Salvage', amount: 0, reason: '' },
      { id: 'excess', kind: 'excess', label: 'Less: Excess', reason: '', flat: null, pct: null, of: 'running', base: null, min: null },
    ]);
    expect(MARINE_TEMPLATE.grossAfterStepId).toBe('bov');
    expect(MARINE_TEMPLATE.chain.map((s) => s.id)).toContain(MARINE_TEMPLATE.grossAfterStepId);
  });

  it('has the pinned checklist', () => {
    expect(MARINE_TEMPLATE.checklist).toEqual([
      'Purchase invoice',
      'Transit documents (LR / BL / AWB / BOE / e-way bill / damage certificate)',
      'Consent letter',
      'Monetary claim / claim bill',
      'Technical / QC report',
    ]);
  });
});

describe('templateFor and newClaimFromTemplate', () => {
  it('templateFor returns the marine template and throws for unavailable departments', () => {
    expect(templateFor('marine')).toBe(MARINE_TEMPLATE);
    expect(() => templateFor('fire')).toThrow();
    expect(() => templateFor('engineering')).toThrow();
  });

  it('creates an open marine claim that does not share state with the template', () => {
    const claim = newClaimFromTemplate('marine', init);
    expect(claim.department).toBe('marine');
    expect(claim.ending).toBe('open');
    expect(claim.id).toBe('c1');
    expect(claim.ownerId).toBe('u1');
    expect(claim.insuredName).toBe('A');
    expect(claim.insurerName).toBe('B');
    expect(claim.ourRef).toBe('R1');
    expect(claim.createdAt).toBe(1000);
    expect(claim.updatedAt).toBe(1000);
    expect(claim.reportDate).toBe('');
    expect(claim.lineItems).toEqual([]);
    expect(claim.gstNote).toBe('');
    expect(claim.sumInsured).toBe(0);
    expect(claim.fee).toEqual(DEFAULT_FEE_INPUT);
    expect(claim.grossAfterStepId).toBe('bov');

    expect(claim.header.find((f) => f.key === 'insured')?.value).toBe('A');
    expect(claim.header.find((f) => f.key === 'insurers')?.value).toBe('B');
    claim.header[0].value = 'mutated';
    claim.sections[0].body = 'mutated';
    claim.chain.pop();
    expect(MARINE_TEMPLATE.header[0].value).toBe('');
    expect(MARINE_TEMPLATE.sections[0].body).toBe('');
    expect(MARINE_TEMPLATE.chain.length).toBe(3);
  });
});
