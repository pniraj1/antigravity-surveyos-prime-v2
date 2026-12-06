// Emulator check: allowedModules on the profile is admin-only.
// Run: firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/rights.check.ts"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, updateDoc } from 'firebase/firestore';
import assert from 'node:assert/strict';

const PROJECT = 'demo-rules';
const HOST = '127.0.0.1';
const PORT = 8080;

function dbAs(name: string, uid: string, email: string) {
  const db = getFirestore(initializeApp({ projectId: PROJECT }, name));
  connectFirestoreEmulator(db, HOST, PORT, { mockUserToken: { user_id: uid, email, email_verified: true } });
  return db;
}

async function seed(uid: string, fields: Record<string, unknown>) {
  const r = await fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/profile/current`,
    { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) },
  );
  assert.ok(r.ok, `seed ${uid} failed: ${r.status}`);
}


async function main() {
  await seed('ownerA', { subscriptionStatus: { stringValue: 'active' } });
  await seed('adminUid', { isAdmin: { booleanValue: true } });
  const ownerDb = dbAs('owner', 'ownerA', 'owner@a.com');
  const adminDb = dbAs('admin', 'adminUid', 'admin@x.com');
  const ref = (db: ReturnType<typeof dbAs>) => doc(db, 'users/ownerA/profile/current');

  await assert.rejects(updateDoc(ref(ownerDb), { allowedModules: ['fire'] })); // owner cannot self-grant
  await updateDoc(ref(adminDb), { allowedModules: ['fire'] }); // admin can
  await assert.rejects(updateDoc(ref(ownerDb), { allowedModules: ['fire', 'marine'] })); // nor widen it
  await updateDoc(ref(ownerDb), { subscriptionStatus: 'active' }); // other fields still writable
  console.log('all rights checks passed');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
