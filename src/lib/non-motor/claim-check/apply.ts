import type { ClaimEnding, NonMotorClaim, ReportSection } from '@/types/non-motor';
import { isLockedSection } from './locks';
import type { Suggestion } from './types';

const OUTCOME_TO_ENDING: Record<NonNullable<Suggestion['outcome']>, ClaimEnding> = {
  Settled: 'settled',
  Withdrawn: 'withdrawn',
};

export function needsConfirm(claim: NonMotorClaim, key: string): boolean {
  const section = claim.sections.find((s) => s.key === key);
  return section !== undefined && section.body.trim().length > 0;
}

export function insertDraft(claim: NonMotorClaim, key: string, text: string): NonMotorClaim {
  const section = claim.sections.find((s) => s.key === key);
  if (isLockedSection(section ?? { key, money: false })) {
    throw new Error('Section is locked to the surveyor');
  }
  if (!section) {
    throw new Error('Unknown section');
  }
  const next: ReportSection = { ...section, body: text };
  delete next.format; // a draft is plain text
  return {
    ...claim,
    sections: claim.sections.map((s) => (s.key === key ? next : s)),
  };
}

export function confirmSuggestion(claim: NonMotorClaim, s: Suggestion): NonMotorClaim {
  if (!s.outcome) return claim;
  return { ...claim, ending: OUTCOME_TO_ENDING[s.outcome] };
}
