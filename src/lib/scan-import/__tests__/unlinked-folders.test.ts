import { describe, it, expect, vi } from 'vitest';
import { unlinkedPhoneFolders } from '../drive-notes';

vi.mock('@/lib/drive', () => ({
  driveRequest: vi.fn(),
}));

vi.mock('@/lib/drive/scan-status-sync', () => ({
  phoneScansFolder: vi.fn(),
}));

describe('unlinkedPhoneFolders', () => {
  it('drops folders used by a claim (by index or scanClaimId), keeps order', () => {
    const a = { id: 'f1', name: 'MH12AB1234', vehicle: 'MH12AB1234' };
    const b = { id: 'f2', name: 'MH14CD5678', vehicle: 'MH14CD5678', scanClaimId: 's2' };
    const c = { id: 'f3', name: 'MH16EF9012', vehicle: 'MH16EF9012' };

    const result = unlinkedPhoneFolders([a, b, c], { x: 'f1' }, new Set(['s2']));

    expect(result).toEqual([c]);
  });
});
