import type { ClaimData } from '@/types/claim';
import { claimProgress, isClaimCompleted } from './progress';

export type Owner = 'you' | 'garage' | 'insurer' | 'held' | 'done';
export type Urgency = 'ok' | 'late' | 'overdue';
export interface ClaimStage { label: string; owner: Owner; since: string; days: number; urgency: Urgency }

/** Days in stage before it turns late / overdue. */
export const LIMITS: Record<'you' | 'garage' | 'insurer', [late: number, overdue: number]> = {
  you: [3, 7], garage: [7, 15], insurer: [30, 60],
};

export const STAGE: Record<string, [Owner, string]> = {
  estimate: ['garage', 'Estimate awaited'],
  bill: ['garage', 'Final bill awaited'],
  surveyPrinted: ['you', 'Survey report due'],
  billChecked: ['you', 'Bill check due'],
  reinspection: ['you', 'Bill check due'],
  billCheckPrinted: ['you', 'Bill check due'],
  photoSheet: ['you', 'Send to insurer'],
  feeBill: ['you', 'Send to insurer'],
  portalReady: ['you', 'Send to insurer'],
  couriered: ['you', 'Send to insurer'],
  portal: ['you', 'Send to insurer'],
  spotFindings: ['you', 'Spot report due'],
  spotPhotos: ['you', 'Spot report due'],
  spotPrinted: ['you', 'Spot report due'],
  inspection: ['you', 'Valuation report due'],
  valPhotos: ['you', 'Valuation report due'],
  valPrinted: ['you', 'Valuation report due'],
  fee: ['insurer', 'Fee unpaid'],
};

export function claimStage(claim: ClaimData, now: Date): ClaimStage {
  const p = claimProgress(claim);
  const since = p.since ?? claim.createdAt;
  const days = Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / 86_400_000) || 0); // ponytail: clock skew / bad date -> 0
  const note = claim.heldNote?.trim();
  if (note) return { label: `On hold: ${note}`, owner: 'held', since, days, urgency: 'ok' };
  const hit = p.next && !isClaimCompleted(claim) ? STAGE[p.next.id] : undefined;
  if (!hit) return { label: 'Closed', owner: 'done', since, days, urgency: 'ok' };
  const [owner, label] = hit;
  const [late, overdue] = LIMITS[owner as 'you' | 'garage' | 'insurer'];
  return { label, owner, since, days, urgency: days >= overdue ? 'overdue' : days >= late ? 'late' : 'ok' };
}
