import { collection, doc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import type { ClaimCheckRun } from './types';

const checksCol = (uid: string, claimId: string) =>
  collection(db, 'users', uid, 'nonMotorClaims', claimId, 'claimChecks');

export async function saveClaimCheck(
  uid: string,
  claimId: string,
  run: ClaimCheckRun,
): Promise<void> {
  const cleaned = JSON.parse(JSON.stringify(run)) as ClaimCheckRun;
  await setDoc(doc(db, 'users', uid, 'nonMotorClaims', claimId, 'claimChecks', run.id), cleaned);
}

export async function latestClaimCheck(
  uid: string,
  claimId: string,
): Promise<ClaimCheckRun | null> {
  const snap = await getDocs(query(checksCol(uid, claimId), orderBy('createdAt', 'desc'), limit(1)));
  const runs = snap.docs
    .map((d) => d.data() as ClaimCheckRun)
    .sort((a, b) => b.createdAt - a.createdAt);
  return runs[0] ?? null;
}
