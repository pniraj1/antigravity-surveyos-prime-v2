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

/** Owner: the firm's ceiling, invoice and earnings rights on. Staff: team_members doc cut to the ceiling. */
export function effectiveRights(a: { isTeamMember: boolean; ceiling?: AppModule[]; member?: TeamRights | null }): Rights {
  const ceiling = a.ceiling ? ALL_MODULES.filter((m) => a.ceiling!.includes(m)) : ALL_MODULES;
  const m = a.isTeamMember ? a.member ?? {} : {};
  const modules = m.modules ? ceiling.filter((x) => m.modules!.includes(x)) : ceiling;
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
