import type { ReportSection } from '@/types/non-motor';

const LOCKED_SECTION_KEYS: ReadonlySet<string> = new Set([
  'adequacyOfPacking',
  'liabilityUnderPolicy',
  'assessmentOfLoss',
  'resultsRecommendation',
]);

export function isLockedSection(s: Pick<ReportSection, 'key' | 'money' | 'draft'>): boolean {
  if (LOCKED_SECTION_KEYS.has(s.key)) return true;
  if (s.key.startsWith('custom-') && !s.draft) return true;
  return s.money && s.key !== 'insuredsClaim';
}

export function draftableSections(sections: ReportSection[]): ReportSection[] {
  return sections.filter((s) => !isLockedSection(s) && s.key !== 'enclosures');
}
