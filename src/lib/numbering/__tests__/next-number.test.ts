import { describe, it, expect } from 'vitest';
import { seedFor, nextNumber } from '../next-number';

describe('seedFor', () => {
  it('uses the last number the user saw', () => {
    expect(seedFor({ lastFinalReportNo: 'FIN/2026/045' }, 'report-final', 2026)).toBe('FIN/2026/045');
    expect(seedFor({ lastSpotReportNo: 'Spot/253' }, 'report-spot', 2026)).toBe('Spot/253');
  });
  it('falls back to the old sequence scheme', () => {
    expect(seedFor({ finalSequence: 12, reportYear: 2026 }, 'report-final', 2026)).toBe('FIN/2026/011');
  });
  it('starts a fresh default series', () => {
    expect(seedFor({}, 'report-spot', 2026)).toBe('SPO/2026/000');
    expect(seedFor({ spotSequence: 5, reportYear: 2025 }, 'report-spot', 2026)).toBe('SPO/2026/000');
  });
});

describe('nextNumber', () => {
  it('increments the counter', () => {
    expect(nextNumber({ last: 'FIN/2026/045' }, 'x', 'report-final', 2026)).toBe('FIN/2026/046');
    expect(nextNumber({ last: 'DIS/26-27/834' }, 'x', 'report-final', 2026)).toBe('DIS/26-27/835');
  });
  it('uses the seed when there is no counter', () => {
    expect(nextNumber(undefined, 'FIN/2026/045', 'report-final', 2026)).toBe('FIN/2026/046');
  });
  it('a Profile "next" wins and is used as-is', () => {
    expect(nextNumber({ last: 'FIN/2026/045', next: 'FIN/2026/100' }, 'x', 'report-final', 2026)).toBe('FIN/2026/100');
  });
  it('falls back to the default scheme when nothing can be incremented', () => {
    expect(nextNumber({ last: 'DRAFT' }, 'x', 'report-spot', 2026)).toBe('SPO/2026/001');
  });
});
