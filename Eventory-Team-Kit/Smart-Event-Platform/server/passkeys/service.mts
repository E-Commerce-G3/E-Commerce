import { createHash } from 'node:crypto';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { MAX_PASSKEYS, type PasskeyStore } from './store.mts';

export class PasskeyError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface PasskeyIdentity {
  verifySession: (token: string) => Promise<{ uid: string; authTime: number; email?: string }>;
  assertActive: (uid: string, authenticationTime?: number) => Promise<void>;
  createToken: (uid: string) => Promise<string>;
}

const RECENT_LOGIN_SECONDS = 300;
const UV_TIMEOUT_MS = 90_000;
const invalidCredential = () => new PasskeyError(401, 'verification-failed',
  'Couldn’t verify this passkey. Try again or use another sign-in method.');

function handleFor(uid: string, rpId: string): Buffer {
  return createHash('sha256').update(JSON.stringify([rpId, uid])).digest();
}

function credentialId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{2,1364}$/.test(value);
}

export class PasskeyService {
  private readonly store: PasskeyStore;
  private readonly identity: PasskeyIdentity;
  private readonly origin: string;
  private readonly rpId: string;

  constructor(
    store: PasskeyStore,
    identity: PasskeyIdentity,
    origin: string,
    rpId: string,
  ) {
    this.store = store;
    this.identity = identity;
    this.origin = origin;
    this.rpId = rpId;
  }

  async enrollOptions(token: string) {
    const user = await this.session(token, true);
    const existing = this.store.list(user.uid);
    if (existing.length >= MAX_PASSKEYS) {
      throw new PasskeyError(409, 'limit', 'Remove an existing passkey before adding another.');
    }
    const options = await generateRegistrationOptions({
      rpName: 'Eventory',
      rpID: this.rpId,
      userID: new Uint8Array(handleFor(user.uid, this.rpId)),
      userName: user.email ?? 'Eventory account',
      attestationType: 'none',
      excludeCredentials: existing.map(({ id }) => ({ id })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      timeout: UV_TIMEOUT_MS,
    });
    return { options, requestId: this.issue('enroll', user.uid, options.challenge) };
  }

  async enrollVerify(token: string, requestId: string, response: RegistrationResponseJSON) {
    const user = await this.session(token, true);
    const { challenge } = this.take(requestId, 'enroll', user.uid);
    const result = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpId,
      requireUserVerification: true,
    }).catch(() => { throw invalidCredential(); });
    if (!result.verified || !result.registrationInfo) throw invalidCredential();
    if (!this.store.enroll(user.uid, result.registrationInfo.credential)) {
      throw new PasskeyError(409, 'not-added', 'This passkey already exists or the account reached its limit.');
    }
    return { passkeys: this.store.list(user.uid) };
  }

  async loginOptions() {
    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      userVerification: 'required',
      timeout: UV_TIMEOUT_MS,
    });
    return { options, requestId: this.issue('login', null, options.challenge) };
  }

  async loginVerify(requestId: string, response: AuthenticationResponseJSON) {
    const { challenge } = this.take(requestId, 'login', null);
    const credential = credentialId(response?.id) ? this.store.get(response.id) : undefined;
    if (!credential || response?.response?.userHandle !== handleFor(credential.uid, this.rpId).toString('base64url')) {
      throw invalidCredential();
    }
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpId,
      credential: { id: credential.id, publicKey: new Uint8Array(credential.publicKey), counter: credential.counter },
      requireUserVerification: true,
    }).catch(() => { throw invalidCredential(); });
    if (!result.verified) throw invalidCredential();
    await this.identity.assertActive(credential.uid, Math.floor(credential.createdAt / 1000));
    if (!this.store.advance(credential, result.authenticationInfo.newCounter)) throw invalidCredential();
    return { customToken: await this.identity.createToken(credential.uid) };
  }

  async list(token: string) {
    const user = await this.session(token, false);
    return { passkeys: this.store.list(user.uid) };
  }

  async remove(token: string, id: unknown) {
    const user = await this.session(token, true);
    if (!credentialId(id) || !this.store.remove(user.uid, id)) {
      throw new PasskeyError(404, 'not-found', 'This passkey is no longer on your account.');
    }
    return { passkeys: this.store.list(user.uid) };
  }

  private async session(token: string, recent: boolean) {
    if (!token) throw new PasskeyError(401, 'sign-in-required', 'Log in to manage your passkeys.');
    const user = await this.identity.verifySession(token);
    if (recent && Date.now() / 1000 - user.authTime > RECENT_LOGIN_SECONDS) {
      throw new PasskeyError(401, 'recent-login-required', 'Log out and log in again before changing passkeys.');
    }
    await this.identity.assertActive(user.uid);
    return user;
  }

  private take(id: string, kind: 'enroll' | 'login', uid: string | null) {
    const record = typeof id === 'string' && id.length === 43 ? this.store.consume(id, kind, uid) : undefined;
    if (!record) throw new PasskeyError(400, 'expired', 'This verification expired. Please start again.');
    return record;
  }

  private issue(kind: 'enroll' | 'login', uid: string | null, challenge: string) {
    const id = this.store.issue(kind, uid, challenge);
    if (!id) throw new PasskeyError(429, 'busy', 'Too many verification attempts. Try again shortly.');
    return id;
  }
}
