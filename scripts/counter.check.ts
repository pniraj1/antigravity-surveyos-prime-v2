// Emulator check for the shared report-number counter.
// Run: firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/counter.check.ts"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import assert from 'node:assert/strict';
import { takeNextNumber, setNextNumber } from '../src/lib/numbering/counter';

const PROJECT = 'demo-rules';
const HOST = '127.0.0.1';
const PORT = 8080;

function dbAs(name: string, uid: string, email: string) {
  const db = getFirestore(initializeApp({ projectId: PROJECT }, name));
  connectFirestoreEmulator(db, HOST, PORT, { mockUserToken: { user_id: uid, email, email_verified: true } });
  return db;
}

const ownerDb = dbAs('owner', 'ownerA', 'owner@a.com');
const staffDb = dbAs('staff', 'staffUid', 'staff@x.com');
const strangerDb = dbAs('stranger', 'otherUid', 'other@x.com');

async function main() {
  // Seed the profile past the rules (admin REST call).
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

  const [a, b] = await Promise.all([
    takeNextNumber(ownerDb, 'ownerA', 'report-final', 'FIN/2026/045', 2026),
    takeNextNumber(staffDb, 'ownerA', 'report-final', 'FIN/2026/045', 2026),
  ]);
  assert.notEqual(a, b);
  assert.deepEqual([a, b].sort(), ['FIN/2026/046', 'FIN/2026/047']);
  await setNextNumber(ownerDb, 'ownerA', 'report-final', 'FIN/2026/100');
  assert.equal(await takeNextNumber(staffDb, 'ownerA', 'report-final', 'x', 2026), 'FIN/2026/100');
  assert.equal(await takeNextNumber(staffDb, 'ownerA', 'report-final', 'x', 2026), 'FIN/2026/101');
  await assert.rejects(takeNextNumber(strangerDb, 'ownerA', 'report-final', 'x', 2026)); // not on the team
  console.log('all counter checks passed');
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
