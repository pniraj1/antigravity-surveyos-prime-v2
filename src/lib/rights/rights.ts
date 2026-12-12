export type AppModule = 'motor' | 'engineering' | 'fire' | 'marine' | 'misc' | 'invoicing';
export const ALL_MODULES: AppModule[] = ['motor', 'engineering', 'fire', 'marine', 'misc', 'invoicing'];

export interface TeamRights {
  modules?: AppModule[];
  canAssignInvoice?: boolean;
  canCancelInvoice?: boolean;
  seesEarnings?: boolean;
  hideEarnings?: boolean;
}

export interface Rights {
  modules: AppModule[];
  canAssignInvoice: boolean;
  canCancelInvoice: boolean;
  seesEarnings: boolean;
}

/** Separate invoice numbers: the firm turned them on and the plan includes invoicing. */
export function usesInvoiceSeries(p: { useInvoiceSeries?: boolean; allowedModules?: AppModule[] }): boolean {
  return p.useInvoiceSeries === true && (p.allowedModules?.includes('invoicing') ?? true);
}

/** Owner: the firm's ceiling, invoice and earnings rights on. Staff: team_members doc cut to the ceiling. */
export function effectiveRights(a: { isTeamMember: boolean; ceiling?: AppModule[]; member?: TeamRights | null; invoiceSeries?: boolean }): Rights {
  const ceiling = a.ceiling ? ALL_MODULES.filter((m) => a.ceiling!.includes(m)) : ALL_MODULES;
  const m = a.isTeamMember ? a.member ?? {} : {};
  const own = m.modules ? ceiling.filter((x) => m.modules!.includes(x)) : ceiling;
  // Only an explicit false: callers that do not know the firm's choice keep invoicing.
  const modules = a.invoiceSeries === false ? own.filter((x) => x !== 'invoicing') : own;
  const invoicing = modules.includes('invoicing');
  const canAssignInvoice = invoicing && (m.canAssignInvoice ?? true);
  return {
    modules,
    canAssignInvoice,
    canCancelInvoice: invoicing && (m.canCancelInvoice ?? m.canAssignInvoice ?? true),
    // Staff with no member doc see no earnings (fail closed); every other staff default stays open.
    seesEarnings: a.isTeamMember ? (a.member ? m.seesEarnings ?? !m.hideEarnings : false) : true,
  };
}
