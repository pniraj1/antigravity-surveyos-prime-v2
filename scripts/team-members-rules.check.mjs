// Firestore rules check for team_members/{email}.
// Run: firebase emulators:exec --only firestore --project demo-rules "node scripts/team-members-rules.check.mjs"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, deleteDoc } from 'firebase/firestore';
import assert from 'node:assert/strict';

const PROJECT = 'demo-rules';
const HOST = '127.0.0.1';
const PORT = 8080;

function dbAs(name, uid, email) {
  const app = initializeApp({ projectId: PROJECT }, name);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, HOST, PORT, { mockUserToken: { user_id: uid, email, email_verified: true } });
  return db;
}

const owner = dbAs('owner', 'ownerA', 'owner@a.com');
const attacker = dbAs('attacker', 'ownerB', 'bad@b.com');
const member = dbAs('member', 'staffUid', 'staff@x.com');
const other = dbAs('other', 'otherUid', 'other@x.com');

const ok = (p, label) => p.then(() => console.log('PASS allow', label), (e) => { throw new Error(`expected allow: ${label}: ${e.message}`); });
const no = (p, label) => p.then(() => { throw new Error(`expected deny: ${label}`); }, (e) => { assert.match(e.code, /permission-denied/); console.log('PASS deny ', label); });

const ref = (db) => doc(db, 'team_members', 'staff@x.com');
const invite = (uid) => ({ firmOwnerUid: uid, status: 'invited', assistantEmail: 'staff@x.com', invitedAt: 't' });

await ok(setDoc(ref(owner), invite('ownerA'), { merge: true }), 'owner invites new email (create)');
await ok(setDoc(ref(owner), invite('ownerA'), { merge: true }), 'owner re-invites own member (update)');
await ok(setDoc(ref(owner), { hideEarnings: true }, { merge: true }), 'owner toggles hideEarnings');
await no(setDoc(ref(attacker), invite('ownerB'), { merge: true }), 'other firm hijacks record (merge)');
await no(setDoc(ref(attacker), invite('ownerB')), 'other firm hijacks record (overwrite)');
await no(setDoc(ref(owner), { firmOwnerUid: 'ownerB' }, { merge: true }), 'owner moves record to another firm');
await no(setDoc(ref(other), { status: 'active' }, { merge: true }), 'unrelated user accepts');
await no(setDoc(ref(member), { status: 'active', firmOwnerUid: 'staffUid' }, { merge: true }), 'member changes firm');
await no(setDoc(ref(member), { status: 'invited', hideEarnings: false }, { merge: true }), 'member edits other fields');
await no(setDoc(ref(member), { status: 'active', assistantUid: 'someoneElse' }, { merge: true }), 'member sets foreign assistantUid');
await ok(setDoc(ref(member), { status: 'active', acceptedAt: 't', assistantUid: 'staffUid' }, { merge: true }), 'member accepts');
await ok(setDoc(ref(member), { status: 'declined', declinedAt: 't' }, { merge: true }), 'member declines');
await no(deleteDoc(ref(attacker)), 'other firm deletes record');
await ok(deleteDoc(ref(owner)), 'owner removes member');
console.log('all team_members rule checks passed');
process.exit(0);
