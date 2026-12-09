#!/usr/bin/env node
// Realtime Database rules tests for firebase/database.rules.json. Emulator only: never live data.
//
//   node firebase/prepare-emulator-rules.mjs
//   npx firebase-tools@15.38.1 emulators:exec --only auth,database --project demo-eventory-rules \
//     --config firebase/emulator.json "node firebase/rules.test.mjs"
//
// Needs Java 11+ for the Database emulator. The `demo-` project id keeps every call offline.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, ref, serverTimestamp, set, update } from 'firebase/database';

const PROJECT = process.env.GCLOUD_PROJECT || 'demo-eventory-rules';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9291';
const DB_HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9292';
const DB_URL = `http://${DB_HOST}?ns=${PROJECT}-default-rtdb`;
const run = Date.now().toString(36);

let failures = 0;
async function check(name, action, allowed) {
  try {
    await action();
    assert.ok(allowed, 'expected PERMISSION_DENIED');
    console.log(`  ok   ${name}`);
  } catch (error) {
    const denied = /permission[_ ]denied/i.test(String(error?.code ?? error?.message ?? error));
    if (!allowed && denied) console.log(`  ok   ${name} (denied)`);
    else {
      failures += 1;
      console.log(`  FAIL ${name}: ${error?.message ?? error}`);
    }
  }
}

/** One signed-in app per person, so their sessions stay separate. */
async function person(label) {
  const app = initializeApp({ apiKey: 'demo-key', projectId: PROJECT, databaseURL: DB_URL }, `${label}-${run}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const db = getDatabase(app);
  const [host, port] = DB_HOST.split(':');
  connectDatabaseEmulator(db, host, Number(port));
  const { user } = await createUserWithEmailAndPassword(auth, `${label}-${run}@example.test`, 'rules-test-password');
  return { app, auth, db, uid: user.uid };
}

/** Admin markers are console-only; the emulator's owner token stands in for the console. */
async function makeAdmin(uid) {
  const response = await fetch(`http://${DB_HOST}/admins/${uid}.json?ns=${PROJECT}-default-rtdb`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: 'true',
  });
  assert.ok(response.ok, `could not seed admin (HTTP ${response.status})`);
}

const record = (accountType, status, extra = {}) => ({
  accountType,
  status,
  fullName: 'Rules Test',
  email: `${accountType}-${run}@example.test`,
  createdAt: serverTimestamp(),
  ...extra,
});

const customer = await person('customer');
const company = await person('company');
const provider = await person('provider');
const admin = await person('admin');
await makeAdmin(admin.uid);

console.log('Registration (users/{uid})');
await check('customer creates own record as active', () => set(ref(customer.db, `users/${customer.uid}`), record('customer', 'active')), true);
await check('company cannot start active', () => set(ref(company.db, `users/${company.uid}`), record('company', 'active')), false);
await check('company creates own record as pending', () => set(ref(company.db, `users/${company.uid}`), record('company', 'pending', { companyName: 'Rules Co' })), true);
await check('service provider cannot start active', () => set(ref(provider.db, `users/${provider.uid}`), record('serviceProvider', 'active')), false);
await check('service provider creates own record as pending', () => set(ref(provider.db, `users/${provider.uid}`), record('serviceProvider', 'pending')), true);
await check('a user cannot create another user’s record', () => set(ref(customer.db, `users/${admin.uid}`), record('customer', 'active')), false);
await check('a record cannot be overwritten by its owner', () => set(ref(customer.db, `users/${customer.uid}`), record('customer', 'active')), false);
await check('unknown fields are rejected', () => set(ref(admin.db, `users/${admin.uid}`), record('customer', 'active', { role: 'admin' })), false);

console.log('Status changes');
await check('company cannot approve itself', () => set(ref(company.db, `users/${company.uid}/status`), 'active'), false);
await check('customer cannot change account type', () => update(ref(customer.db, `users/${customer.uid}`), { accountType: 'company' }), false);
await check('admin approves a pending company', () => set(ref(admin.db, `users/${company.uid}/status`), 'active'), true);
await check('admin suspends a customer', () => set(ref(admin.db, `users/${customer.uid}/status`), 'suspended'), true);
await check('admin rejects a pending provider', () => set(ref(admin.db, `users/${company.uid}/status`), 'rejected'), true);
await check('admin reactivates a customer', () => set(ref(admin.db, `users/${customer.uid}/status`), 'active'), true);
await check('admin cannot write an invalid status', () => set(ref(admin.db, `users/${customer.uid}/status`), 'approved'), false);

console.log('Reads');
await check('signed-in user reads own record', () => get(ref(customer.db, `users/${customer.uid}`)), true);
await check('user cannot read another record', () => get(ref(customer.db, `users/${company.uid}`)), false);
await check('user cannot list all accounts', () => get(ref(customer.db, 'users')), false);
await check('admin lists all accounts (AuthService.listAccounts)', async () => {
  const snapshot = await get(ref(admin.db, 'users'));
  assert.ok(Object.keys(snapshot.val() ?? {}).length >= 3, 'expected the test accounts');
}, true);
await check('user reads own admin marker', () => get(ref(admin.db, `admins/${admin.uid}`)), true);
await check('user cannot read another admin marker', () => get(ref(customer.db, `admins/${admin.uid}`)), false);
await check('nobody can write admin markers from the app', () => set(ref(admin.db, `admins/${customer.uid}`), true), false);

await signOut(customer.auth);
console.log('Signed out');
await check('signed-out client cannot read accounts', () => get(ref(customer.db, 'users')), false);
await check('signed-out client cannot read a record', () => get(ref(customer.db, `users/${company.uid}`)), false);

await Promise.all([customer, company, provider, admin].map((p) => deleteApp(p.app)));
console.log(failures ? `\n${failures} rule check(s) failed.` : '\nAll rule checks passed.');
process.exit(failures ? 1 : 0);
