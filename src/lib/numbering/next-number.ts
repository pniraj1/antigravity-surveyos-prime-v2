// Pure next-number logic for shared report series (no Firestore, no store).
// Relative/type-only imports only so `npx tsx` can run it.

import type { SurveyorProfile } from '../../types';

export type Series = 'report-spot' | 'report-final' | 'invoice';

export interface CounterDoc {
  last?: string;
  next?: string;
  lastAt?: { toDate(): Date };
}

const PREFIX: Record<Series, string> = { 'report-spot': 'SPO', 'report-final': 'FIN', invoice: 'INV' };

/**
 * Infers the next report number from the surveyor's last-used format.
 * Increments the last numeric token that isn't a 4-digit year (20xx),
 * preserving zero-padding:
 *   "spot-257-2026/2027" → "spot-258-2026/2027"
 *   "SPO/2026/003"       → "SPO/2026/004"
 *   "Spot/253"           → "Spot/254"
 * Returns null if no incrementable number is found (caller falls back to
 * the default SPO/YYYY/NNN scheme).
 */
// ponytail: heuristic can't tell a 2-digit fiscal year ("26/27") from a sequence — extend the year filter if a surveyor reports it
export function incrementReportNo(last: string): string | null {
  const tokens = [...last.matchAll(/\d+/g)].filter(m => !/^20\d{2}$/.test(m[0]));
  const target = tokens[tokens.length - 1];
  if (!target || target.index === undefined) return null;
  const next = String(parseInt(target[0], 10) + 1).padStart(target[0].length, '0');
  return last.slice(0, target.index) + next + last.slice(target.index + target[0].length);
}

type SeedProfile = Pick<
  SurveyorProfile,
  'lastSpotReportNo' | 'lastFinalReportNo' | 'spotSequence' | 'finalSequence' | 'reportYear'
>;

/** The "last number used" a missing counter should start from. */
export function seedFor(profile: Partial<SeedProfile>, series: Series, year: number): string {
  const prefix = PREFIX[series];
  const spot = series === 'report-spot';
  const last = spot ? profile.lastSpotReportNo : profile.lastFinalReportNo;
  if (last) return last;
  const seq = spot ? profile.spotSequence : profile.finalSequence;
  if (seq && profile.reportYear === year) {
    return `${prefix}/${year}/${String(seq - 1).padStart(3, '0')}`;
  }
  return `${prefix}/${year}/000`;
}

/** What a series restarts at when no running number can be found. */
export function restartNumber(series: Series, year: number): string {
  return `${PREFIX[series]}/${year}/001`;
}

export function nextNumber(
  counter: CounterDoc | undefined,
  seed: string,
  series: Series,
  year: number,
): string {
  if (counter?.next) return counter.next;
  return incrementReportNo(counter?.last ?? seed) ?? restartNumber(series, year);
}
