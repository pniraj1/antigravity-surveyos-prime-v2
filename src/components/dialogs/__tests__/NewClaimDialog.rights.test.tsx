// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rights = vi.hoisted(() => ({ modules: ['motor'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rights.modules }) }));
vi.mock('@/lib/storage/indexeddb', () => ({ getAllClaims: async () => [], getClaim: vi.fn(), saveClaim: vi.fn() }));
vi.mock('@/lib/scan-import/drive-notes', async (orig) => ({
  ...(await orig<typeof import('@/lib/scan-import/drive-notes')>()),
  listScanDriveFolders: async () => [],
}));
vi.mock('@/lib/drive', () => ({ driveRequest: vi.fn(), findRootFolder: async () => 'root', loadDriveIndexStrict: async () => ({}) }));
vi.mock('@/lib/drive/scan-status-sync', () => ({ phoneScansFolder: vi.fn() }));
vi.mock('@/lib/storage/claim-folder-store', () => ({ askForClaimFolder: vi.fn() }));
vi.mock('@/lib/navigation/viewport', () => ({ isNarrowViewport: () => false }));
vi.mock('@/lib/numbering/assign-report-no', () => ({ assignReportNo: vi.fn() }));
vi.mock('@/stores/profile-store', () => ({ useProfileStore: { getState: () => ({}) } }));
vi.mock('@/stores/claim-store', () => {
  const state = { currentClaimId: 'c', newClaim: vi.fn(), updateVehicle: vi.fn(), updateClaim: vi.fn() };
  const useClaimStore: any = () => state;
  useClaimStore.getState = () => state;
  return { useClaimStore };
});

import { NewClaimDialog } from '../NewClaimDialog';
import { useUIStore } from '@/stores/ui-store';

let container: HTMLDivElement;
let root: Root;
const render = async () => {
  await act(async () => { root.render(<NewClaimDialog />); });
  await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
};

beforeEach(() => {
  useUIStore.setState({ isNewClaimDialogOpen: true });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('NewClaimDialog rights', () => {
  it('no motor right: says so and Close shuts the dialog', async () => {
    rights.modules = ['marine'];
    await render();
    expect(container.textContent).toContain('Motor is not part of your plan.');
    expect(container.textContent).not.toContain('Create Claim');
    const close = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Close')!;
    await act(async () => { close.click(); });
    expect(useUIStore.getState().isNewClaimDialogOpen).toBe(false);
  });

  it('motor allowed: normal form', async () => {
    rights.modules = ['motor'];
    await render();
    expect(container.textContent).toContain('Create Claim');
    expect(container.textContent).not.toContain('not part of your plan');
  });
});
