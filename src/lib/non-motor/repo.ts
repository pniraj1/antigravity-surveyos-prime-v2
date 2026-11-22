import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import type { Department, NonMotorClaim } from '@/types/non-motor';
import { newClaimFromTemplate } from './templates';

const claimsCol = (uid: string) => collection(db, 'users', uid, 'nonMotorClaims');

export async function listNonMotorClaims(uid: string, dept: Department): Promise<NonMotorClaim[]> {
  const snap = await getDocs(query(claimsCol(uid), where('department', '==', dept)));
  // ponytail: client sort avoids a composite index; add one if lists pass ~500
  return snap.docs.map((d) => d.data() as NonMotorClaim).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNonMotorClaim(uid: string, id: string): Promise<NonMotorClaim | null> {
  const snap = await getDoc(doc(db, 'users', uid, 'nonMotorClaims', id));
  return snap.exists() ? (snap.data() as NonMotorClaim) : null;
}

export async function saveNonMotorClaim(uid: string, claim: NonMotorClaim): Promise<NonMotorClaim> {
  const saved = { ...claim, updatedAt: Date.now() };
  await setDoc(doc(db, 'users', uid, 'nonMotorClaims', claim.id), saved);
  return saved;
}

export async function createNonMotorClaim(
  uid: string,
  dept: Department,
  init: { insuredName: string; insurerName: string; ourRef: string },
): Promise<NonMotorClaim> {
  const id = doc(claimsCol(uid)).id;
  const claim = newClaimFromTemplate(dept, { ...init, id, ownerId: uid, now: Date.now() });
  await setDoc(doc(db, 'users', uid, 'nonMotorClaims', id), claim);
  return claim;
}
