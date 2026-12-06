// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import * as ReactDOMClient from 'react-dom/client';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const getAllClaims = vi.fn();
vi.mock('@/lib/storage/indexeddb', () => ({
  getAllClaims: () => getAllClaims(),
  getClaim: vi.fn(),
  saveClaim: vi.fn(),
}));

const listScanDriveFolders = vi.fn();
vi.mock('@/lib/scan-import/drive-notes', async (orig) => ({
  ...(await orig<typeof import('@/lib/scan-import/drive-notes')>()),
  listScanDriveFolders: () => listScanDriveFolders(),
}));

const findRootFolder = vi.fn();
const loadDriveIndexStrict = vi.fn();
vi.mock('@/lib/drive', () => ({
  driveRequest: vi.fn(),
  findRootFolder: () => findRootFolder(),
  loadDriveIndexStrict: (...a: unknown[]) => loadDriveIndexStrict(...a),
}));
vi.mock('@/lib/drive/scan-status-sync', () => ({ phoneScansFolder: vi.fn() }));

const askForClaimFolder = vi.fn();
vi.mock('@/lib/storage/claim-folder-store', () => ({ askForClaimFolder: (...a: unknown[]) => askForClaimFolder(...a) }));

vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: ['motor'] }) }));
vi.mock('@/lib/navigation/viewport', () => ({ isNarrowViewport: () => false }));

const assignReportNo = vi.fn(async () => 'R-1');
vi.mock('@/lib/numbering/assign-report-no', () => ({ assignReportNo: (...a: unknown[]) => assignReportNo(...(a as [])) }));
vi.mock('@/stores/profile-store', () => ({
  useProfileStore: { getState: () => ({}) },
}));

vi.mock('@/stores/claim-store', () => {
  const state = {
    currentClaimId: 'new-claim',
    newClaim: vi.fn(),
    updateVehicle: vi.fn(),
    updateClaim: vi.fn(),
  };
  const useClaimStore: any = () => state;
  useClaimStore.getState = () => state;
  return { useClaimStore };
});

import { NewClaimDialog } from '../NewClaimDialog';
import { useUIStore } from '@/stores/ui-store';

const A = { id: 'fa', name: 'MH12AB1234 - NIA', vehicle: 'MH12AB1234', modifiedTime: '2026-11-20T10:00:00Z' };
const B = { id: 'fb', name: 'MH12AB1234 - UIIC', vehicle: 'MH12AB1234', modifiedTime: '2026-11-19T10:00:00Z' };
const C = { id: 'fc', name: 'MH14CD5678 - NIA', vehicle: 'MH14CD5678', modifiedTime: '2026-11-18T10:00:00Z' };

describe('NewClaimDialog from phone', () => {
  let container: HTMLDivElement;
  let root: ReactDOMClient.Root;
  const flush = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
  const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(400); });
  const type = (v: string) => act(async () => {
    const input = container.querySelector('input:not([type=checkbox])') as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const create = async () => {
    const btn = [...container.querySelectorAll('button')].find(b => b.textContent === 'Create Claim')!;
    await act(async () => { btn.click(); });
  };
  const rows = () => [...container.querySelectorAll('button[data-phone-folder]')] as HTMLButtonElement[];

  beforeEach(async () => {
    vi.useFakeTimers();
    getAllClaims.mockReset().mockResolvedValue([]);
    listScanDriveFolders.mockReset().mockResolvedValue([A, C]);
    findRootFolder.mockReset().mockResolvedValue('root');
    loadDriveIndexStrict.mockReset().mockResolvedValue({});
    askForClaimFolder.mockClear();
    assignReportNo.mockClear();
    useUIStore.setState({ isNewClaimDialogOpen: true, pendingPhoneFolder: null, activeTab: 'dashboard' });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = ReactDOMClient.createRoot(container);
    await act(async () => { root.render(<NewClaimDialog />); });
    await flush();
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

  it('lists unlinked phone folders and tapping one fills the vehicle number', async () => {
    expect(container.textContent).toContain('From phone');
    expect(rows()).toHaveLength(2);
    await act(async () => { rows()[1].click(); });
    expect((container.querySelector('input') as HTMLInputElement).value).toBe('MH14CD5678');
  });

  it('Drive failure: no From phone section, dialog still creates', async () => {
    act(() => root.unmount());
    listScanDriveFolders.mockResolvedValue([A]); // folders list fine, index load fails
    loadDriveIndexStrict.mockRejectedValue(new Error('drive down'));
    root = ReactDOMClient.createRoot(container);
    await act(async () => { root.render(<NewClaimDialog />); });
    await flush();
    expect(container.textContent).not.toContain('From phone');
    await type('MH01XY0001');
    await settle();
    await create();
    expect(askForClaimFolder).toHaveBeenCalledWith('new-claim');
    expect(useUIStore.getState().pendingPhoneFolder).toBeNull();
  });

  it('two folders for the typed vehicle: none picked, both shown', async () => {
    act(() => root.unmount());
    listScanDriveFolders.mockResolvedValue([A, B, C]);
    root = ReactDOMClient.createRoot(container);
    await act(async () => { root.render(<NewClaimDialog />); });
    await flush();
    await type('mh12 ab 1234');
    await settle();
    expect(rows()).toHaveLength(2);
    expect(container.textContent).not.toContain('Phone scans found');
    await create();
    expect(useUIStore.getState().pendingPhoneFolder).toBeNull();
    expect(askForClaimFolder).toHaveBeenCalled();
  });

  it('editing the vehicle after a pick drops the pick', async () => {
    await act(async () => { rows()[0].click(); });
    await type('MH99ZZ9999');
    await settle();
    await create();
    expect(useUIStore.getState().pendingPhoneFolder).toBeNull();
    expect(askForClaimFolder).toHaveBeenCalled();
  });

  it('create with a pick sets pendingPhoneFolder and skips askForClaimFolder', async () => {
    await act(async () => { rows()[0].click(); });
    await settle();
    await create();
    expect(useUIStore.getState().pendingPhoneFolder).toEqual({ claimId: 'new-claim', folder: A });
    expect(askForClaimFolder).not.toHaveBeenCalled();
    expect(useUIStore.getState().activeTab).toBe('documents');
  });

  it('a second Create while the number is being taken does nothing', async () => {
    let release!: (v: string) => void;
    assignReportNo.mockImplementationOnce(() => new Promise<string>(r => { release = r; }));
    await act(async () => { rows()[0].click(); });
    await settle();
    await create();
    await act(async () => { ([...container.querySelectorAll('button')].find(b => b.textContent?.includes('Getting number'))!).click(); });
    expect(assignReportNo).toHaveBeenCalledTimes(1);
    const btn = (t: string) => [...container.querySelectorAll('button')].find(b => b.textContent?.includes(t))!;
    expect(btn('Getting number').disabled).toBe(true);
    expect(btn('Cancel').disabled).toBe(true);
    await act(async () => { release('R-9'); });
  });

  it('a single typed match is picked and announced', async () => {
    await type('MH14CD5678');
    await settle();
    expect(container.textContent).toContain('Phone scans found: MH14CD5678 - NIA');
    await create();
    expect(useUIStore.getState().pendingPhoneFolder?.folder).toEqual(C);
  });

  it("Don't use on an auto-pick creates without a phone folder", async () => {
    await type('MH14CD5678');
    await settle();
    const btn = [...container.querySelectorAll('button')].find(b => b.textContent === "Don't use")!;
    await act(async () => { btn.click(); });
    expect(container.textContent).not.toContain('Phone scans found');
    await create();
    expect(useUIStore.getState().pendingPhoneFolder).toBeNull();
    expect(askForClaimFolder).toHaveBeenCalledWith('new-claim');
  });
});
