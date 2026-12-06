import { describe, it, expect } from 'vitest';
import { effectiveRights, ALL_MODULES } from '../rights';

describe('effectiveRights', () => {
  it('staff with no member doc see no earnings', () => {
    expect(effectiveRights({ isTeamMember: true, member: null }).seesEarnings).toBe(false);
  });
  it('owner without ceiling gets everything', () => {
    expect(effectiveRights({ isTeamMember: false })).toEqual({ modules: ALL_MODULES, canAssignInvoice: true, canCancelInvoice: true, seesEarnings: true });
  });
  it('owner gets the ceiling', () => {
    expect(effectiveRights({ isTeamMember: false, ceiling: ['fire', 'invoicing'] }).modules).toEqual(['fire', 'invoicing']);
  });
  it('staff defaults follow today', () => {
    const r = effectiveRights({ isTeamMember: true, member: { hideEarnings: true } });
    expect(r).toEqual({ modules: ALL_MODULES, canAssignInvoice: true, canCancelInvoice: true, seesEarnings: false });
  });
  it('staff modules are cut to the ceiling, in ALL_MODULES order', () => {
    expect(effectiveRights({ isTeamMember: true, ceiling: ['fire', 'marine', 'invoicing'], member: { modules: ['invoicing', 'motor', 'fire'] } }).modules)
      .toEqual(['fire', 'invoicing']);
  });
  it('cancel follows assign unless set', () => {
    expect(effectiveRights({ isTeamMember: true, member: { canAssignInvoice: false } }).canCancelInvoice).toBe(false);
    expect(effectiveRights({ isTeamMember: true, member: { canAssignInvoice: false, canCancelInvoice: true } }).canCancelInvoice).toBe(true);
  });
  it('no invoicing module means no invoice rights', () => {
    const r = effectiveRights({ isTeamMember: true, ceiling: ['fire'] });
    expect([r.canAssignInvoice, r.canCancelInvoice]).toEqual([false, false]);
  });
  it('no invoicing module removes invoice rights for the owner too', () => {
    const r = effectiveRights({ isTeamMember: false, ceiling: ['fire'] });
    expect([r.canAssignInvoice, r.canCancelInvoice]).toEqual([false, false]);
  });
  it('seesEarnings set explicitly wins over hideEarnings', () => {
    expect(effectiveRights({ isTeamMember: true, member: { hideEarnings: true, seesEarnings: true } }).seesEarnings).toBe(true);
  });
  it('owner ignores staff rights passed in', () => {
    const r = effectiveRights({ isTeamMember: false, member: { canAssignInvoice: false, seesEarnings: false, modules: ['fire'] } });
    expect(r).toEqual({ modules: ALL_MODULES, canAssignInvoice: true, canCancelInvoice: true, seesEarnings: true });
  });
});
