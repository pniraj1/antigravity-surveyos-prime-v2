// Emulator check for invoice records and their rules.
// Run: firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/invoices.check.ts"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import assert from 'node:assert/strict';
import { setDoc, deleteDoc, doc, updateDoc, getDocs, collection, deleteField } from 'firebase/firestore';
import { setNextNumber } from '../src/lib/numbering/counter';
import { issueInvoice, cancelInvoice } from '../src/lib/invoices/repo';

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
const adminDb = dbAs('admin', 'adminUid', 'admin@x.com');
const strangerDb = dbAs('stranger', 'otherUid', 'other@x.com');

const draft = (claimId: string) => ({
  date: '2026-12-06', claimId, claimKind: 'motor' as const, claimLabel: 'MH01', insurer: 'ICICI',
  billTo: { office: 'o', address: 'a', gstin: 'g' }, taxable: 100, cgst: 9, sgst: 9, igst: 0, total: 118, issuedBy: 'owner@a.com',
});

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

  const seedAdmin = await fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/users/adminUid/profile/current`,
    {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { isAdmin: { booleanValue: true } } }),
    },
  );
  assert.ok(seedAdmin.ok, `admin seed failed: ${seedAdmin.status}`);

  await setNextNumber(ownerDb, 'ownerA', 'invoice', 'DIS/26-27/873');
  const [a, b] = await Promise.all([issueInvoice(ownerDb, 'ownerA', draft('c1')), issueInvoice(staffDb, 'ownerA', draft('c2'))]);
  assert.deepEqual([a.number, b.number].sort(), ['DIS/26-27/873', 'DIS/26-27/874']);
  await assert.rejects(deleteDoc(doc(staffDb, 'users/ownerA/invoices', a.id))); // never deleted
  await assert.rejects(updateDoc(doc(staffDb, 'users/ownerA/invoices', a.id), { number: 'X' })); // number fixed
  await cancelInvoice(staffDb, 'ownerA', a, 'staff@x.com', 'wrong insurer');
  await assert.rejects(updateDoc(doc(ownerDb, 'users/ownerA/invoices', a.id), { status: 'issued' })); // stays cancelled
  await assert.rejects(issueInvoice(strangerDb, 'ownerA', draft('c3'))); // not on the team
  await assert.rejects(getDocs(collection(strangerDb, 'users/ownerA/invoices')));
  const ref = doc(ownerDb, 'users/ownerA/invoices', b.id);
  await assert.rejects(deleteDoc(doc(adminDb, 'users/ownerA/invoices', b.id))); // admin can't delete either
  await assert.rejects(updateDoc(doc(adminDb, 'users/ownerA/invoices', b.id), { number: 'X' })); // nor renumber
  await assert.rejects(updateDoc(doc(ownerDb, 'users/ownerA/invoices', a.id), { status: 'x' })); // cancelled -> x
  await assert.rejects(updateDoc(ref, { status: 'x' })); // junk status
  await assert.rejects(updateDoc(ref, { status: deleteField() })); // status removed
  const { id: _i, ...rest } = b;
  await assert.rejects(setDoc(doc(ownerDb, 'users/ownerA/invoices', 'made-up'), { ...rest, number: 'DIS/26-27/999' })); // no counter take
  await assert.rejects(setDoc(doc(ownerDb, 'users/ownerA/invoices', 'made-up2'), { ...rest, number: 'DIS/26-27/874', status: 'cancelled' })); // not issued
  console.log('all invoice checks passed');
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
