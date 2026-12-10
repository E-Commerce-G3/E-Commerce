import assert from 'node:assert/strict';
import test from 'node:test';
import { PasskeyService, type PasskeyIdentity } from './service.mts';
import { MAX_PASSKEYS, PasskeyStore } from './store.mts';

const origin = 'http://localhost:4306';
const makeStore = () => new PasskeyStore(':memory:', origin);

test('enrollment challenges are bound to the authenticated UID and single use', () => {
  usingStore((store) => {
    const id = store.issue('enroll', 'original', 'challenge', 1_000)!;
    assert.equal(store.consume(id, 'login', null, 1_001), undefined);
    assert.equal(store.consume(id, 'enroll', 'another', 1_001), undefined);
    assert.equal(store.consume(id, 'enroll', 'original', 1_001)?.challenge, 'challenge');
    assert.equal(store.consume(id, 'enroll', 'original', 1_001), undefined);
  });
});

test('expires challenges and allows only one consumer', async () => {
  await usingStoreAsync(async (store) => {
    const expired = store.issue('login', null, 'expired', 1_000)!;
    assert.equal(store.consume(expired, 'login', null, 181_000), undefined);
    const current = store.issue('login', null, 'current', 181_001)!;
    const results = await Promise.all([
      Promise.resolve().then(() => store.consume(current, 'login', null, 181_002)),
      Promise.resolve().then(() => store.consume(current, 'login', null, 181_002)),
    ]);
    assert.equal(results.filter(Boolean).length, 1);
  });
});

test('a credential ID cannot move between users, and removal is scoped to its owner', () => {
  usingStore((store) => {
    const credential = { id: 'example-key', counter: 0, publicKey: new Uint8Array([1, 2, 3]) };
    assert.equal(store.enroll('original', credential), true);
    assert.equal(store.enroll('other', credential), false);
    assert.equal(store.remove('other', credential.id), false);
    assert.equal(store.get(credential.id)?.uid, 'original');
    const first = store.get(credential.id)!;
    assert.equal(store.advance(first, 0), true, 'synced passkeys can use a zero counter');
    assert.equal(store.advance(first, 0), false, 'a parallel request cannot reuse a stale credential');
    const current = store.get(credential.id)!;
    assert.equal(store.remove('original', credential.id), true);
    assert.equal(store.advance(current, 1), false, 'removal invalidates an in-flight verification');
  });
});

test('caps enrollments per account', () => {
  usingStore((store) => {
    for (let index = 0; index < MAX_PASSKEYS; index++) {
      assert.ok(store.enroll('uid', { id: String(index), counter: 0, publicKey: new Uint8Array([1]) }));
    }
    assert.equal(store.enroll('uid', { id: 'overflow', counter: 0, publicKey: new Uint8Array([1]) }), false);
    assert.equal(store.list('uid').length, MAX_PASSKEYS);
  });
});

test('requires an active and recently authenticated Firebase user for enrollment and removal', async () => {
  await usingStoreAsync(async (store) => {
    let authTime = Math.floor(Date.now() / 1000) - 360;
    let active = true;
    const identity: PasskeyIdentity = {
      verifySession: async () => ({ uid: 'uid', authTime, email: 'demo@example.test' }),
      assertActive: async () => { if (!active) throw new Error('inactive'); },
      createToken: async () => { throw new Error('must not create a custom token'); },
    };
    const service = new PasskeyService(store, identity, origin, 'localhost');
    await assert.rejects(service.enrollOptions(''), { code: 'sign-in-required' });
    await assert.rejects(service.enrollOptions('signed-token'), { code: 'recent-login-required' });
    await assert.rejects(service.remove('signed-token', 'example-key'), { code: 'recent-login-required' });
    authTime += 360;
    active = false;
    await assert.rejects(service.enrollOptions('signed-token'), /inactive/);
    active = true;
    const { options } = await service.enrollOptions('signed-token');
    assert.equal(options.authenticatorSelection?.residentKey, 'required');
    assert.equal(options.authenticatorSelection?.userVerification, 'required');
  });
});

function usingStore(run: (store: PasskeyStore) => void) {
  const store = makeStore();
  try { run(store); } finally { store.close(); }
}

async function usingStoreAsync(run: (store: PasskeyStore) => Promise<void>) {
  const store = makeStore();
  try { await run(store); } finally { store.close(); }
}
