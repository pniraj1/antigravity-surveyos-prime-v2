import { describe, it, expect } from 'vitest';
import { createBlankClaim, type ClaimData } from '@/types/claim';
import type { ClaimDocument } from '@/types/documents';
import { claimStage } from '../stage';

const now = new Date('2026-11-21T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const doc = (type: ClaimDocument['type'], addedAt: string): ClaimDocument => ({
  id: `${type}-1`, type, relPath: `${type}.pdf`, mime: 'application/pdf', size: 1, addedAt, source: 'upload', devices: [],
});
const verified = (c: ClaimData): ClaimData => ({
  ...c,
  documentVerification: Object.fromEntries(
    Object.entries(c.documentVerification).map(([k, v]) => [k, { ...v, status: 'YES' }]),
  ) as ClaimData['documentVerification'],
});

describe('claimStage', () => {
  it('blank final claim created 10 days ago → garage, Estimate awaited, late', () => {
    const s = claimStage({ ...createBlankClaim('final'), createdAt: daysAgo(10) }, now);
    expect(s).toMatchObject({ owner: 'garage', label: 'Estimate awaited', days: 10, urgency: 'late' });
  });

  it('estimate in, report unprinted 8 days → you, Survey report due, overdue', () => {
    const c: ClaimData = { ...verified(createBlankClaim('final')), documents: { e: doc('estimate', daysAgo(8)) } };
    expect(claimStage(c, now)).toMatchObject({ owner: 'you', label: 'Survey report due', days: 8, urgency: 'overdue' });
  });

  it('dispatched, fee unpaid 61 days → insurer, Fee unpaid, overdue', () => {
    const c: ClaimData = {
      ...verified(createBlankClaim('final')),
      documents: { e: doc('estimate', daysAgo(80)), i: doc('invoice', daysAgo(75)) },
      billCheck: { ...createBlankClaim('final').billCheck, verifiedBySurveyor: true, verifiedAt: daysAgo(70) },
      printedAt: {
        surveyReport: daysAgo(78), billCheckReport: daysAgo(68), photoSheet: daysAgo(67), feeBill: daysAgo(66),
      },
      courieredAt: daysAgo(65),
      portalUploadedAt: daysAgo(61),
    };
    expect(claimStage(c, now)).toMatchObject({ owner: 'insurer', label: 'Fee unpaid', days: 61, urgency: 'overdue' });
  });

  it('heldNote wins and is never red', () => {
    const c = { ...createBlankClaim('final'), createdAt: daysAgo(100), heldNote: ' waiting for RC ' };
    expect(claimStage(c, now)).toMatchObject({ owner: 'held', label: 'On hold: waiting for RC', urgency: 'ok' });
  });

  it('completed → done, Closed, ok', () => {
    const c = { ...createBlankClaim('final'), createdAt: daysAgo(100), completedAt: daysAgo(1) };
    expect(claimStage(c, now)).toMatchObject({ owner: 'done', label: 'Closed', urgency: 'ok' });
  });

  it('spot blank → you, Spot report due', () => {
    expect(claimStage(createBlankClaim('spot'), now)).toMatchObject({ owner: 'you', label: 'Spot report due' });
  });

  it('valuation blank → you, Valuation report due', () => {
    expect(claimStage(createBlankClaim('valuation'), now)).toMatchObject({ owner: 'you', label: 'Valuation report due' });
  });
});
