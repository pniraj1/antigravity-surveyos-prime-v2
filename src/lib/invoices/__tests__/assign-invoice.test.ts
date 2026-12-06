import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/invoices/repo', () => ({ issueInvoice: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/lib/firebase/config', () => ({ db: {} }));

import { issueInvoice } from '@/lib/invoices/repo';
import { toast } from 'sonner';
import { assignInvoice } from '../assign-invoice';
import { useAuthStore } from '@/stores/auth-store';

const draft = {
  claimId: 'c1', claimKind: 'motor' as const, claimLabel: 'MH01', insurer: 'NIA',
  billTo: { office: 'o', address: 'a', gstin: '' }, taxable: 100, cgst: 9, sgst: 9, igst: 0, total: 118,
};
const err = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ activeWorkspaceUid: 'ownerA', user: { email: 'staff@x.com' } as never });
});
afterEach(() => vi.unstubAllGlobals());

describe('assignInvoice', () => {
  it('issues with email and IST date', async () => {
    vi.mocked(issueInvoice).mockResolvedValue({ id: 'i', number: 'N1' } as never);
    expect((await assignInvoice(draft))?.number).toBe('N1');
    expect(issueInvoice).toHaveBeenCalledWith(expect.anything(), 'ownerA',
      expect.objectContaining({ issuedBy: 'staff@x.com', date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), claimId: 'c1' }));
  });
  it('signed out -> toast, no issue', async () => {
    useAuthStore.setState({ activeWorkspaceUid: null });
    expect(await assignInvoice(draft)).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('Sign in to assign the number');
    expect(issueInvoice).not.toHaveBeenCalled();
  });
  it('offline -> toast, no issue', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(await assignInvoice(draft)).toBeNull();
    expect(issueInvoice).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Needs a connection to assign the invoice number');
  });
  it('permission denied -> denied toast', async () => {
    vi.mocked(issueInvoice).mockRejectedValue(err('permission-denied'));
    expect(await assignInvoice(draft)).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('Not allowed to assign the invoice number — check your subscription or team access');
  });
  it('other failure -> connection toast', async () => {
    vi.mocked(issueInvoice).mockRejectedValue(err('unavailable'));
    await assignInvoice(draft);
    expect(toast.error).toHaveBeenCalledWith('Needs a connection to assign the invoice number');
  });
  it('duplicate-number -> its toast and onDuplicate, never the connection toast', async () => {
    vi.mocked(issueInvoice).mockRejectedValue(Object.assign(new Error('Invoice number DIS/26-27/873 is already used'), { code: 'duplicate-number', number: 'DIS/26-27/873' }));
    const onDup = vi.fn();
    expect(await assignInvoice(draft, onDup)).toBeNull();
    expect(onDup).toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(toast.error).mock.calls[0][0]).toBe('DIS/26-27/873 is already used — enter a later invoice number');
  });
});
