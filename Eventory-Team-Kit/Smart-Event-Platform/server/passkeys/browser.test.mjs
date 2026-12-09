import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { chromium } from 'playwright';

const origin = 'http://localhost:4306';
const firebaseProject = 'demo-eventory-passkeys';
const authEmulator = 'http://127.0.0.1:9291/identitytoolkit.googleapis.com/v1';
const databaseEmulator = 'http://127.0.0.1:9292';
const email = `eventory-passkey-${randomBytes(8).toString('hex')}@example.test`;
const password = 'Password-' + randomBytes(24).toString('hex');
const seedResponse = await fetch(authEmulator + '/accounts:signUp?key=demo-key', {
  method: 'POST',
  body: JSON.stringify({ email, password, returnSecureToken: true }),
  headers: { 'Content-Type': 'application/json' },
});
assert.equal(seedResponse.status, 200, 'create a disposable Firebase emulator user');
const { localId: uid, idToken } = await seedResponse.json();
const record = new URL(`/users/${uid}.json`, databaseEmulator);
record.searchParams.set('ns', firebaseProject + '-default-rtdb');
record.searchParams.set('auth', idToken);
assert.equal((await fetch(record, {
  method: 'PUT',
  body: JSON.stringify({
    fullName: 'Passkey QA',
    accountType: 'customer',
    status: 'active',
    email,
    createdAt: { '.sv': 'timestamp' },
  }),
})).status, 200, 'write account using the exact Auth UID and client rules');

const health = await fetch(origin + '/api/passkeys/health');
assert.deepEqual(await health.json(), { available: true }, 'use the Angular same-origin proxy');

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15_000);
  // All test writes target the Firebase emulators. Keep unrelated catalog/profile calls local to the test.
  await page.route('https://*.mockapi.io/**', (route) => route.fulfill({ json: [] }));
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('WebAuthn.enable');
  const { authenticatorId } = await devtools.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const login = async () => {
    await page.goto(origin + '/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await button('Log in').click();
    await page.waitForURL(origin + '/');
    await page.goto(origin + '/login');
    await page.getByText('Signed in as ' + email + '.').waitFor();
  };
  const logout = async () => {
    await page.goto(origin + '/login');
    await button('Sign out').click();
    await button('Sign in with a passkey').waitFor();
  };
  const api = async (action, payload) => page.evaluate(async ({ action, payload }) => {
    const response = await fetch('/api/passkeys/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { status: response.status, body: await response.json() };
  }, { action, payload });

  await login();
  await button('Add a passkey').click();
  await page.getByText('Passkey added. You can use it after signing out.').waitFor();
  const { credentials } = await devtools.send('WebAuthn.getCredentials', { authenticatorId });
  assert.equal(credentials.length, 1);
  console.log('PASS virtual platform passkey enrollment with server verification');

  await logout();
  await page.goto(origin + '/account/profile');
  await page.waitForURL(/\/login\?returnUrl=/);
  let assertion;
  await page.route('**/api/passkeys/login/verify', async (route) => {
    assertion = route.request().postDataJSON();
    await route.continue();
  });
  const exchange = page.waitForResponse((response) => response.url().includes('/accounts:signInWithCustomToken'));
  await button('Sign in with a passkey').click();
  const signIn = await exchange;
  assert.equal(signIn.status(), 200, 'Firebase accepted the server custom token');
  const { idToken: newIdToken } = await signIn.json();
  const claims = JSON.parse(Buffer.from(newIdToken.split('.')[1], 'base64url').toString());
  assert.equal(claims.sub, uid, 'new Firebase session must have the original exact UID');
  await page.waitForURL(origin + '/account/profile');
  console.log('PASS full Firebase logout, guarded redirect, new custom-token session with original UID, and protected route');

  const replay = await api('login/verify', assertion);
  assert.equal(replay.status, 400);
  assert.equal(replay.body.code, 'expired');
  console.log('PASS replay rejected after successful authentication');

  await logout();
  const tamper = async (route) => {
    const body = route.request().postDataJSON();
    const signature = Buffer.from(body.response.response.signature, 'base64url');
    signature[signature.length - 1] ^= 1;
    body.response.response.signature = signature.toString('base64url');
    await route.continue({ postData: JSON.stringify(body) });
  };
  await page.route('**/api/passkeys/login/verify', tamper, { times: 1 });
  await button('Sign in with a passkey').click();
  await page.getByRole('alert').filter({ hasText: 'Couldn’t verify this passkey' }).waitFor();
  console.log('PASS modified assertion signature rejected without a Firebase sign-in');

  const statusUrl = new URL(`/users/${uid}/status.json`, databaseEmulator);
  statusUrl.searchParams.set('ns', firebaseProject + '-default-rtdb');
  async function status(value) {
    assert.equal((await fetch(statusUrl, {
      method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(value),
    })).status, 200);
  }
  for (const value of ['pending', 'suspended']) {
    await status(value);
    await button('Sign in with a passkey').click();
    await page.getByRole('alert').filter({ hasText: 'This account can’t sign in' }).waitFor();
    console.log(`PASS ${value} account refused even with a correctly signed assertion`);
  }
  await status('active');

  await login();
  await button('Remove passkey').click();
  await button('Confirm removal').click();
  await page.getByText('Passkey removed from Eventory.').waitFor();
  await logout();
  await button('Sign in with a passkey').click();
  await page.getByRole('alert').filter({ hasText: 'Couldn’t verify this passkey' }).waitFor();
  await login();
  console.log('PASS removed passkey rejected and password recovery still works');
} finally {
  await browser.close();
}
