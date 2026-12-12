import { describe, it, expect } from 'vitest';
import { effectiveRights, usesInvoiceSeries, ALL_MODULES } from '../rights';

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
  it('invoiceSeries false drops invoicing and its rights; omitted keeps it', () => {
    const off = effectiveRights({ isTeamMember: false, invoiceSeries: false });
    expect(off.modules).not.toContain('invoicing');
    expect(off.canAssignInvoice).toBe(false);
    expect(off.canCancelInvoice).toBe(false);
    expect(effectiveRights({ isTeamMember: false }).modules).toContain('invoicing');
  });
  it('usesInvoiceSeries: off unless the flag is on and the plan has invoicing', () => {
    expect(usesInvoiceSeries({})).toBe(false);
    expect(usesInvoiceSeries({ useInvoiceSeries: true })).toBe(true);
    expect(usesInvoiceSeries({ useInvoiceSeries: true, allowedModules: ['motor'] })).toBe(false);
  });
});
