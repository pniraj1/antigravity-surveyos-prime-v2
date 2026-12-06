import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../counter', () => ({ takeNextNumber: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));

import { takeNextNumber } from '../counter';
import { toast } from 'sonner';
import { assignReportNo } from '../assign-report-no';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ activeWorkspaceUid: 'ownerA' });
  useProfileStore.setState({
    profile: { ...useProfileStore.getState().profile, lastFinalReportNo: 'FIN/2026/045' },
  });
});

describe('assignReportNo', () => {
  it('returns the shared number', async () => {
    vi.mocked(takeNextNumber).mockResolvedValue('FIN/2026/046');
    expect(await assignReportNo('final')).toBe('FIN/2026/046');
    expect(takeNextNumber).toHaveBeenCalledWith(expect.anything(), 'ownerA', 'report-final', 'FIN/2026/045', expect.any(Number));
  });
  it('offline -> null and a toast, no throw', async () => {
    vi.mocked(takeNextNumber).mockRejectedValue(new Error('unavailable'));
    expect(await assignReportNo('spot')).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('Needs a connection to assign the number');
  });
  it('browser offline -> fails fast, no Firestore call', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(await assignReportNo('final')).toBeNull();
    vi.unstubAllGlobals();
    expect(takeNextNumber).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Needs a connection to assign the number');
  });
  it('permission denied -> its own toast', async () => {
    vi.mocked(takeNextNumber).mockRejectedValue(Object.assign(new Error('x'), { code: 'permission-denied' }));
    expect(await assignReportNo('final')).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('Not allowed to assign the number — check your subscription or team access');
  });
  it('no workspace -> null without touching Firestore', async () => {
    useAuthStore.setState({ activeWorkspaceUid: '' });
    expect(await assignReportNo('final')).toBeNull();
    expect(takeNextNumber).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Sign in to assign the number');
  });
});
