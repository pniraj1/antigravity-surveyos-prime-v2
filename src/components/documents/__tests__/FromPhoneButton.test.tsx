import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { useClaimStore } from '@/stores/claim-store';
import { useUIStore } from '@/stores/ui-store';
import * as claimFolderStore from '@/lib/storage/claim-folder-store';
import { importFromDrive } from '@/lib/scan-import/drive-source';
import { onePhoneFolderFor } from '@/lib/scan-import/drive-notes';
import { saveDriveIndex } from '@/lib/drive';
import * as directoryHandle from '@/lib/local-sync/directory-handle';
import { toast } from 'sonner';
import { recordingsFromDriveFolder } from '@/lib/scan-import/walkround-read';
import { videosFromDriveFolder } from '@/lib/scan-import/videos';
import { FromPhoneButton, scanResultMessage } from '../FromPhoneButton';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

// Radix dialogs portal out of static markup; render them inline so the content can be asserted.
vi.mock('@/components/ui/dialog', () => {
  const Pass = ({ children }: any) => <div>{children}</div>;
  return {
    Dialog: ({ open, children }: any) => (open ? <div>{children}</div> : null),
    DialogContent: Pass,
    DialogHeader: Pass,
    DialogTitle: Pass,
    DialogDescription: Pass,
    DialogFooter: Pass,
  };
});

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
}));

vi.mock('@/lib/local-sync/directory-handle', () => ({
  getStoredRootHandle: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/scan-import/drive-source', () => ({
  importFromDrive: vi.fn().mockResolvedValue({
    result: { status: 'done', added: 2, skipped: 0, failed: 0, contactsFilled: 0 },
    moveFailed: 0,
    mismatched: [],
  }),
}));

vi.mock('@/lib/scan-import/walkround-read', async (orig) => ({
  ...(await orig<typeof import('@/lib/scan-import/walkround-read')>()),
  recordingsFromDriveFolder: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/scan-import/videos', () => ({
  videosFromDriveFolder: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/scan-import/drive-notes', () => ({
  fetchNotesFromScanFolder: vi.fn().mockResolvedValue(null),
  listScanDriveFolders: vi.fn().mockResolvedValue([]),
  onePhoneFolderFor: vi.fn().mockResolvedValue(null),
  formatSyncTime: vi.fn().mockReturnValue('Just now'),
}));

describe('FromPhoneButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(true);
    useClaimStore.setState({
      currentClaim: {
        id: 'claim-123',
        vehicle: { registrationNumber: 'MH02CB1234' },
      } as any,
    });
    useUIStore.setState({
      isDriveConnected: true,
      driveEmail: 'surveyor@example.com',
    });
  });

  it('renders "From Phone" with no Notes/Scans menu', () => {
    const html = renderToStaticMarkup(<FromPhoneButton />);
    expect(html).toContain('From Phone');
    expect(html).not.toContain('aria-haspopup');
    expect(html).not.toContain('Phone Notes');
    expect(html).not.toContain('Phone Scans &amp; Photos');
  });

  it('initialOpen directly opens PhoneFolderPickerDialog without intermediate 3-option modal', () => {
    const html = renderToStaticMarkup(<FromPhoneButton initialOpen />);
    expect(html).toContain('Select Phone Scan Folder');
    expect(html).not.toContain('Choose the zip SurveyOS Scan shared');
    expect(html).not.toContain('From this Computer (.zip)');
    expect(html).toContain('Pick from computer (.zip)');
  });

  it('allows computer file pick via fallback in folder picker dialog and file input', () => {
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
    const html = renderToStaticMarkup(<FromPhoneButton initialOpen />);
    expect(html).toContain('Select Phone Scan Folder');
    expect(html).toContain('Pick from computer (.zip)');
    expect(html).toContain('type="file"');
    expect(html).toContain('accept=".zip"');
  });

  it('respects disabled state when no claim is loaded', () => {
    useClaimStore.setState({ currentClaim: null });
    const html = renderToStaticMarkup(<FromPhoneButton />);
    expect(html).toContain('disabled');
  });

  it('respects explicit disabled prop', () => {
    const html = renderToStaticMarkup(<FromPhoneButton disabled={true} />);
    expect(html).toContain('disabled');
  });

  it('getAction exposes open/close', () => {
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    expect(typeof actions.open).toBe('function');
    expect(typeof actions.close).toBe('function');
    expect(() => actions.open()).not.toThrow();
  });

  it('no claim folder: asks through the one folder window and keeps the Drive folder waiting', async () => {
    vi.mocked(claimFolderStore.getClaimFolderHandle).mockResolvedValueOnce(null);
    vi.mocked(claimFolderStore.askForClaimFolder).mockClear();
    let actions: any = null;

    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'drive-folder-2', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });

    expect(claimFolderStore.getClaimFolderHandle).toHaveBeenCalledWith('claim-123');
    expect(claimFolderStore.askForClaimFolder).toHaveBeenCalledWith('claim-123');
    expect(actions.getPendingDriveFolderId()).toBe('drive-folder-2');
    expect(importFromDrive).not.toHaveBeenCalled();
  });

  it('resumes pending drive import when folder is allocated', async () => {
    vi.mocked(claimFolderStore.getClaimFolderHandle).mockResolvedValueOnce(null);
    let actions: any = null;

    renderToStaticMarkup(
      <FromPhoneButton
        getAction={(a) => { actions = a; }}
      />
    );

    const mockFolder = {
      id: 'drive-folder-3',
      name: 'MH02CB1234 - NIA',
      vehicle: 'MH02CB1234',
    };

    await actions.handleSelectFolder(mockFolder);
    expect(actions.getPendingDriveFolderId()).toBe('drive-folder-3');

    // Surveyor connects folder, auto-resuming import
    actions.resumePendingImport('claim-123');

    expect(actions.getPendingDriveFolderId()).toBeNull();
    expect(importFromDrive).toHaveBeenCalledWith(expect.anything(), 'drive-folder-3');
  });

  it('when getClaimFolderHandle returns an existing handle, immediately imports from Drive', async () => {
    vi.mocked(claimFolderStore.getClaimFolderHandle).mockResolvedValueOnce({} as any);
    let actions: any = null;

    renderToStaticMarkup(
      <FromPhoneButton
        getAction={(a) => { actions = a; }}
      />
    );

    const mockFolder = {
      id: 'drive-folder-existing',
      name: 'MH02CB1234 - NIA',
      vehicle: 'MH02CB1234',
    };

    await actions.handleSelectFolder(mockFolder);

    expect(importFromDrive).toHaveBeenCalledWith(expect.anything(), 'drive-folder-existing');
    expect(actions.getPendingDriveFolderId()).toBeNull();
  });

  it('older root folder needs no claim folder prompt', async () => {
    vi.mocked(claimFolderStore.getClaimFolderHandle).mockResolvedValueOnce(null);
    vi.mocked(directoryHandle.getStoredRootHandle).mockResolvedValueOnce({} as any);
    vi.mocked(claimFolderStore.askForClaimFolder).mockClear();
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'drive-folder-root', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
    expect(importFromDrive).toHaveBeenCalledWith(expect.anything(), 'drive-folder-root');
    expect(claimFolderStore.askForClaimFolder).not.toHaveBeenCalled();
  });
});

describe('FromPhoneButton: one Drive folder per claim (spec 2026-11-21)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(claimFolderStore.getClaimFolderHandle).mockResolvedValue({} as any);
  });

  it('From Phone with one phone folder for the vehicle: imports it straight away, no picker', async () => {
    useClaimStore.setState({ currentClaim: { id: 'claim-123', vehicle: { registrationNumber: 'MH02CB1234' } } as any });
    vi.mocked(onePhoneFolderFor).mockResolvedValueOnce({ id: 'phone-1', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234', scanClaimId: 's1' });
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.open();
    await vi.waitFor(() => expect(importFromDrive).toHaveBeenCalledWith(expect.anything(), 'phone-1'));
    expect(onePhoneFolderFor).toHaveBeenCalledWith('MH02CB1234', 'claim-123', {});
    expect(useClaimStore.getState().currentClaim?.gDriveFolderId).toBe('phone-1');
  });

  it('a picked phone folder never replaces a home folder the claim already has', async () => {
    useClaimStore.setState({ currentClaim: { id: 'claim-123', gDriveFolderId: 'prime-home', vehicle: { registrationNumber: 'MH02CB1234' } } as any });
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'phone-2', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234', scanClaimId: 's2' });
    const c = useClaimStore.getState().currentClaim!;
    expect(c.gDriveFolderId).toBe('prime-home');
    expect(c.scanClaimId).toBe('s2');
    expect(saveDriveIndex).not.toHaveBeenCalled();
    expect(importFromDrive).toHaveBeenCalledWith(expect.anything(), 'phone-2'); // files come in and move home
  });
});

describe('FromPhoneButton: walk-round recordings straight from the Drive folder', () => {
  const rec = { path: 'Recordings/Walk-round 1.m4a', name: 'Walk-round 1.m4a', number: 1, sha256: 'a', seconds: 1, recordedAt: '', driveId: 'r1' };
  beforeEach(() => {
    vi.clearAllMocks();
    useClaimStore.setState({ currentClaim: { id: 'claim-123', vehicle: { registrationNumber: 'MH02CB1234' } } as any });
  });

  it('no local folder support (Android Chrome, Firefox, Safari): reads recordings from the phone folder', async () => {
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
    vi.mocked(recordingsFromDriveFolder).mockResolvedValueOnce([rec]);
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'phone-3', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
    expect(recordingsFromDriveFolder).toHaveBeenCalledWith('phone-3');
    expect(importFromDrive).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalledWith('No notes or documents found in this Drive folder.');
  });

  it('no local folder support and nothing on Drive: says so once', async () => {
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'phone-4', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
    expect(toast.info).toHaveBeenCalledWith('No notes or documents found in this Drive folder.');
  });

  it('an applied recording is not offered again: no dialog, no toast', async () => {
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
    useClaimStore.setState({ currentClaim: { id: 'claim-123', vehicle: { registrationNumber: 'MH02CB1234' },
      scanImport: { at: '', decided: {}, recordings: { a: { readAt: 't', name: 'Walk-round 1.m4a', result: {}, appliedAt: 't' } } } } as any });
    vi.mocked(recordingsFromDriveFolder).mockResolvedValueOnce([rec]);
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'phone-5', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
    expect(toast.info).toHaveBeenCalledWith('No notes or documents found in this Drive folder.'); // nothing new was queued
  });

  it('Drive fails once (network blip): asks again quietly, no error shown', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
      vi.mocked(recordingsFromDriveFolder).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([rec]);
      let actions: any = null;
      renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
      const done = actions.handleSelectFolder({ id: 'phone-7', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
      await vi.advanceTimersByTimeAsync(2000);
      await done;
      expect(recordingsFromDriveFolder).toHaveBeenCalledTimes(2);
      expect(toast.error).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });

  it('Drive fails twice: says so with Try again, and never "nothing found"', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
      vi.mocked(recordingsFromDriveFolder).mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
      let actions: any = null;
      renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
      const done = actions.handleSelectFolder({ id: 'phone-8', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
      await vi.advanceTimersByTimeAsync(2000);
      await done;
      expect(toast.error).toHaveBeenCalledWith("Couldn't get the walk-round recording from Drive.",
        expect.objectContaining({ duration: Infinity, action: expect.objectContaining({ label: 'Try again' }) }));
      expect(toast.info).not.toHaveBeenCalledWith('No notes or documents found in this Drive folder.');
      // Try again asks Drive once more
      vi.mocked(recordingsFromDriveFolder).mockResolvedValueOnce([]);
      (vi.mocked(toast.error).mock.calls[0][1] as any).action.onClick();
      await vi.advanceTimersByTimeAsync(0);
      expect(recordingsFromDriveFolder).toHaveBeenCalledTimes(3);
    } finally { vi.useRealTimers(); }
  });

  it('needs-permission: still reads recordings from the phone folder', async () => {
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(true);
    vi.mocked(claimFolderStore.getClaimFolderHandle).mockResolvedValue({} as any);
    vi.mocked(importFromDrive).mockResolvedValueOnce({ result: { status: 'needs-permission' }, moveFailed: 0, mismatched: [] } as any);
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'phone-6', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
    expect(recordingsFromDriveFolder).toHaveBeenCalledWith('phone-6');
  });
});

describe('FromPhoneButton: site videos from the Drive folder', () => {
  const vid = { name: 'Spot Video 1.mp4', kind: 'spot' as const, seconds: 5, takenAt: '', sound: true, driveId: 'v1' };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(claimFolderStore.isLocalFolderSupported).mockReturnValue(false);
    useClaimStore.setState({ currentClaim: { id: 'claim-123', vehicle: { registrationNumber: 'MH02CB1234' } } as any });
  });

  it('drive folder videos are saved on the claim', async () => {
    vi.mocked(videosFromDriveFolder).mockResolvedValueOnce([vid]);
    let actions: any = null;
    renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
    await actions.handleSelectFolder({ id: 'phone-v1', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
    expect(videosFromDriveFolder).toHaveBeenCalledWith('phone-v1');
    expect(useClaimStore.getState().currentClaim?.phoneVideos).toEqual([vid]);
  });

  it('video list failure says so with Try again', async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(videosFromDriveFolder).mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
      let actions: any = null;
      renderToStaticMarkup(<FromPhoneButton getAction={(a) => { actions = a; }} />);
      const done = actions.handleSelectFolder({ id: 'phone-v2', name: 'MH02CB1234 - NIA', vehicle: 'MH02CB1234' });
      await vi.advanceTimersByTimeAsync(2000);
      await done;
      expect(toast.error).toHaveBeenCalledWith("Couldn't get the video list from Drive.",
        expect.objectContaining({ id: 'video-fetch', duration: Infinity }));
    } finally { vi.useRealTimers(); }
  });
});

describe('scanResultMessage', () => {
  it('needs-folder with notes says notes came in', () => {
    expect(scanResultMessage({ status: 'needs-folder', notes: { spot: {} } })).toEqual({
      kind: 'info',
      text: 'Documents and photos were not saved yet: choose the claim folder in the window, then bring the phone scans again.',
    });
  });
  it('needs-permission with notes says to click Allow access', () => {
    expect(scanResultMessage({ status: 'needs-permission', notes: { spot: {} } })).toEqual({
      kind: 'info',
      text: 'Documents and photos were not saved: click Allow access on the folder line on the Documents tab.',
    });
  });
  it('needs-folder without notes keeps the old error', () => {
    expect(scanResultMessage({ status: 'needs-folder', notes: null })?.kind).toBe('error');
  });
  it('cancelled needs no toast', () => {
    expect(scanResultMessage({ status: 'cancelled' })).toBeNull();
  });
});
