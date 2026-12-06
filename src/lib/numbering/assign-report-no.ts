import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { takeNextNumber } from './counter';
import { seedFor, type Series } from './next-number';

/** Takes the next report number from the firm's shared counter. Null (with a toast) if it can't. */
export async function assignReportNo(surveyType: string): Promise<string | null> {
  const firmUid = useAuthStore.getState().activeWorkspaceUid;
  if (!firmUid) {
    toast.error('Sign in to assign the number');
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    toast.error('Needs a connection to assign the number');
    return null;
  }
  const series: Series = surveyType === 'spot' ? 'report-spot' : 'report-final';
  const year = new Date().getFullYear();
  const seed = seedFor(useProfileStore.getState().profile, series, year);
  try {
    return await takeNextNumber(db, firmUid, series, seed, year);
  } catch (e) {
    const denied = (e as { code?: string })?.code === 'permission-denied';
    toast.error(
      denied
        ? 'Not allowed to assign the number — check your subscription or team access'
        : 'Needs a connection to assign the number',
    );
    return null;
  }
}
