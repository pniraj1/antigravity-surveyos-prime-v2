// Emulator check for invoice records and their rules.
// Run: firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/invoices.check.ts"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import assert from 'node:assert/strict';
import { writeBatch, setDoc, deleteDoc, doc, updateDoc, getDocs, collection, deleteField } from 'firebase/firestore';
import { setNextNumber, readCounter } from '../src/lib/numbering/counter';
import { issueInvoice, cancelInvoice, invoiceNumberKey } from '../src/lib/invoices/repo';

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
  // Staff invoice rights live on their team_members doc (rules: canAssignInvoice / canCancelInvoice, default on).
  const seedMember = await fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/team_members/staff@x.com`,
    {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { firmOwnerUid: { stringValue: 'ownerA' }, status: { stringValue: 'active' } } }),
    },
  );
  assert.ok(seedMember.ok, `member seed failed: ${seedMember.status}`);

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
  const inv = (id: string) => doc(ownerDb, 'users/ownerA/invoices', id);
  const lastBefore = (await readCounter(ownerDb, 'ownerA', 'invoice'))?.last;
  assert.equal(lastBefore, 'DIS/26-27/874');
  // (a) plain setDoc with the current last number, no marker
  await assert.rejects(setDoc(inv('dup'), { ...rest, number: lastBefore }));
  // (b) fresh number, status cancelled
  await assert.rejects(setDoc(inv('canc'), { ...rest, number: 'DIS/26-27/900', numberKey: invoiceNumberKey('DIS/26-27/900'), status: 'cancelled' }));
  // (c) counter set back to a used number: issue refuses, counter untouched
  await setNextNumber(ownerDb, 'ownerA', 'invoice', 'DIS/26-27/873');
  await assert.rejects(issueInvoice(ownerDb, 'ownerA', draft('c4')), (e: unknown) => (e as { code?: string }).code === 'duplicate-number');
  assert.equal((await readCounter(ownerDb, 'ownerA', 'invoice'))?.last, 'DIS/26-27/874');
  // (d) hand-written batch: marker + invoice for a used number
  const used = writeBatch(ownerDb);
  used.set(doc(ownerDb, 'users/ownerA/invoiceNumbers', invoiceNumberKey(a.number)), { number: a.number, invoiceId: 'dup2' });
  used.set(inv('dup2'), { ...rest, number: a.number, numberKey: invoiceNumberKey(a.number) });
  await assert.rejects(used.commit());
  // (f) markers can't be changed or removed
  const m = doc(ownerDb, 'users/ownerA/invoiceNumbers', invoiceNumberKey(a.number));
  await assert.rejects(updateDoc(m, { invoiceId: 'other' }));
  await assert.rejects(deleteDoc(m));
  // (e) first-ever invoice on a fresh firm (no counter) works
  const seedB = await fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/users/ownerB/profile/current`,
    {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { subscriptionStatus: { stringValue: 'active' } } }),
    },
  );
  assert.ok(seedB.ok, `seed B failed: ${seedB.status}`);
  const first = await issueInvoice(dbAs('ownerB', 'ownerB', 'b@b.com'), 'ownerB', draft('c9'));
  assert.match(first.number, /\/001$/);
  console.log('all invoice checks passed');
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
