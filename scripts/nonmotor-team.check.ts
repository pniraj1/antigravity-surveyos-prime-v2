// Emulator check: a team member can write the firm's non-motor claims; an outsider cannot.
// Run: firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/nonmotor-team.check.ts"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, setDoc, getDoc, doc } from 'firebase/firestore';
import assert from 'node:assert/strict';

const PROJECT = 'demo-rules';
const HOST = '127.0.0.1';
const PORT = 8080;

function dbAs(name: string, uid: string, email: string) {
  const db = getFirestore(initializeApp({ projectId: PROJECT }, name));
  connectFirestoreEmulator(db, HOST, PORT, { mockUserToken: { user_id: uid, email, email_verified: true } });
  return db;
}

async function main() {
  const seed = await fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/users/ownerA/profile/current`,
    {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          subscriptionStatus: { stringValue: 'active' },
          teamEmails: { arrayValue: { values: [{ stringValue: 'staff@x.com' }] } },
        },
      }),
    },
  );
  assert.ok(seed.ok, `seed failed: ${seed.status}`);

  const ref = (db: ReturnType<typeof dbAs>) => doc(db, 'users/ownerA/nonMotorClaims/x');
  await setDoc(ref(dbAs('owner', 'ownerA', 'owner@a.com')), { insuredName: 'by owner' });
  const staff = dbAs('staff', 'staffUid', 'staff@x.com');
  await setDoc(ref(staff), { insuredName: 'by staff' });
  assert.equal((await getDoc(ref(staff))).data()?.insuredName, 'by staff');
  const stranger = dbAs('stranger', 'otherUid', 'other@x.com');
  await assert.rejects(setDoc(ref(stranger), { insuredName: 'nope' }));
  await assert.rejects(getDoc(ref(stranger)));
  console.log('nonmotor-team OK');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
