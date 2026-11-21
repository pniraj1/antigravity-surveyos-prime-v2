// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useClaimStore } from '@/stores/claim-store';
import { useUIStore } from '@/stores/ui-store';
import * as claimFolderStore from '@/lib/storage/claim-folder-store';
import { FromPhoneButton } from '../FromPhoneButton';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), loading: vi.fn(), dismiss: vi.fn() },
}));
vi.mock('@/lib/drive', () => ({
  loadDriveIndex: vi.fn().mockResolvedValue({}),
  loadDriveIndexStrict: vi.fn().mockResolvedValue({}),
  saveDriveIndex: vi.fn().mockResolvedValue(undefined),
  linkGoogleDrive: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/storage/claim-folder-store', () => ({
  isLocalFolderSupported: vi.fn().mockReturnValue(true),
  getClaimFolderHandle: vi.fn().mockResolvedValue(null),
  pickClaimFolder: vi.fn(),
  askForClaimFolder: vi.fn(),
  FOLDER_SKIPPED_EVENT: 'surveyos:claim-folder-skipped',
  FOLDER_UPDATED_EVENT: 'surveyos:claim-folder-updated',
}));
vi.mock('@/lib/local-sync/directory-handle', () => ({ getStoredRootHandle: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/scan-import/drive-source', () => ({ importFromDrive: vi.fn() }));
vi.mock('@/lib/scan-import/drive-notes', () => ({
  fetchNotesFromScanFolder: vi.fn().mockResolvedValue(null),
  listScanDriveFolders: vi.fn().mockResolvedValue([]),
  onePhoneFolderFor: vi.fn().mockResolvedValue(null),
  formatSyncTime: vi.fn().mockReturnValue('Just now'),
}));

const folder = { id: 'drive-folder-9', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' } as any;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe('FromPhoneButton pending folder', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    useClaimStore.setState({ currentClaim: { id: 'claim-123', vehicle: { registrationNumber: 'MH02CB1234' } } as any });
    useUIStore.setState({ pendingPhoneFolder: null });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  const mount = async () => { await act(async () => { root.render(<FromPhoneButton />); }); await flush(); };

  it('runs handleSelectFolder once for a pending folder of the open claim', async () => {
    await mount();
    await act(async () => { useUIStore.getState().setPendingPhoneFolder({ claimId: 'claim-123', folder }); });
    await flush();
    // no local folder handle: handleSelectFolder asks for one, which proves it ran
    expect(claimFolderStore.askForClaimFolder).toHaveBeenCalledTimes(1);
    expect(claimFolderStore.askForClaimFolder).toHaveBeenCalledWith('claim-123');
    expect(useUIStore.getState().pendingPhoneFolder).toBeNull();
  });

  it('consumes a pending folder that was set before the button mounted', async () => {
    useUIStore.setState({ pendingPhoneFolder: { claimId: 'claim-123', folder } });
    await mount();
    expect(claimFolderStore.askForClaimFolder).toHaveBeenCalledTimes(1);
    expect(claimFolderStore.askForClaimFolder).toHaveBeenCalledWith('claim-123');
    expect(useUIStore.getState().pendingPhoneFolder).toBeNull();
  });

  it('ignores a pending folder for a different claim', async () => {
    await mount();
    await act(async () => { useUIStore.getState().setPendingPhoneFolder({ claimId: 'other', folder }); });
    await flush();
    expect(claimFolderStore.askForClaimFolder).not.toHaveBeenCalled();
    expect(useUIStore.getState().pendingPhoneFolder?.claimId).toBe('other');
  });
});
