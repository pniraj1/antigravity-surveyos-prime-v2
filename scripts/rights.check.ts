// Emulator check: allowedModules on the profile is admin-only; staff invoice rights.
// Run: firebase emulators:exec --only firestore --project demo-rules "npx tsx scripts/rights.check.ts"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, updateDoc } from 'firebase/firestore';
import { issueInvoice, cancelInvoice } from '../src/lib/invoices/repo';
import assert from 'node:assert/strict';

const PROJECT = 'demo-rules';
const HOST = '127.0.0.1';
const PORT = 8080;

function dbAs(name: string, uid: string, email: string) {
  const db = getFirestore(initializeApp({ projectId: PROJECT }, name));
  connectFirestoreEmulator(db, HOST, PORT, { mockUserToken: { user_id: uid, email, email_verified: true } });
  return db;
}

// Writes past the rules (admin REST call); PATCH without a mask replaces the whole doc.
async function seedDoc(path: string, fields: Record<string, unknown>) {
  const r = await fetch(
    `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) },
  );
  assert.ok(r.ok, `seed ${path} failed: ${r.status}`);
}
const seed = (uid: string, fields: Record<string, unknown>) => seedDoc(`users/${uid}/profile/current`, fields);

const draft = (claimId: string) => ({
  date: '2026-12-06', claimId, claimKind: 'motor' as const, claimLabel: 'MH01', insurer: 'ICICI',
  billTo: { office: 'o', address: 'a', gstin: 'g' }, taxable: 100, cgst: 9, sgst: 9, igst: 0, total: 118, issuedBy: 'x',
});

async function invoiceRightsChecks() {
  await seed('firmA', {
    subscriptionStatus: { stringValue: 'active' },
    teamEmails: { arrayValue: { values: [{ stringValue: 'Ravi@Diligent.in' }] } },
  });
  const member = (extra: Record<string, unknown> = {}, firm = 'firmA') =>
    seedDoc('team_members/ravi@diligent.in', { firmOwnerUid: { stringValue: firm }, status: { stringValue: 'active' }, ...extra });
  const off = { booleanValue: false };
  const on = { booleanValue: true };
  const owner = dbAs('firmA', 'firmA', 'boss@diligent.in');
  const ravi = dbAs('ravi', 'raviUid', 'Ravi@Diligent.in');
  const inv = (db: ReturnType<typeof dbAs>, id: string) => doc(db, 'users/firmA/invoices', id);

  // 1. no rights fields: staff may issue (invoice + marker)
  await member();
  await issueInvoice(ravi, 'firmA', draft('r1'));
  // 2. canAssignInvoice false: issue denied
  await member({ canAssignInvoice: off });
  await assert.rejects(issueInvoice(ravi, 'firmA', draft('r2')), 'case 2');
  // 3. assign off, cancel on: cancel and other edits allowed
  const i3 = await issueInvoice(owner, 'firmA', draft('r3'));
  await member({ canAssignInvoice: off, canCancelInvoice: on });
  await updateDoc(inv(ravi, i3.id), { billTo: { office: 'p', address: 'b', gstin: 'h' } });
  await cancelInvoice(ravi, 'firmA', i3, 'Ravi@Diligent.in');
  // 4. cancel off: cancel denied, date edit allowed
  const i4 = await issueInvoice(owner, 'firmA', draft('r4'));
  await member({ canCancelInvoice: off });
  await assert.rejects(cancelInvoice(ravi, 'firmA', i4, 'Ravi@Diligent.in'), 'case 4');
  await updateDoc(inv(ravi, i4.id), { date: '2026-12-07' });
  // 4b. cancel defaults to assign: assign off, cancel unset -> cancel denied
  await member({ canAssignInvoice: off });
  await assert.rejects(cancelInvoice(ravi, 'firmA', i4, 'Ravi@Diligent.in'), 'case 4b');
  // 5. member doc belongs to another firm: issue denied even though on firmA's teamEmails
  await member({}, 'firmB');
  await assert.rejects(issueInvoice(ravi, 'firmA', draft('r5')), 'case 5');
  // 6. the owner needs no member doc
  const i6 = await issueInvoice(owner, 'firmA', draft('r6'));
  await cancelInvoice(owner, 'firmA', i6, 'boss@diligent.in');
  // 7. staff can't grant themselves a right
  await member({ canAssignInvoice: off });
  await assert.rejects(updateDoc(doc(ravi, 'team_members/ravi@diligent.in'), { canAssignInvoice: true }), 'case 7');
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
  await invoiceRightsChecks();
  console.log('all rights checks passed');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
