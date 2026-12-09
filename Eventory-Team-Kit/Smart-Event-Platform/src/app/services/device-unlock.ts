import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const STORAGE_PREFIX = 'eventory.device-unlock.v1.';
const TIMEOUT_MS = 60_000;
const credentialIdPattern = /^[A-Za-z0-9_-]{2,1364}$/;

function encodeId(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decodeId(id: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(id.replaceAll('-', '+').replaceAll('_', '/')), (byte) =>
    byte.charCodeAt(0),
  );
}

function randomBytes(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(32));
}

/** Browser-local opt-in. No keys, tokens, assertions or biometric data are persisted here. */
@Injectable({ providedIn: 'root' })
export class DeviceUnlock {
  private readonly revision = signal(0);

  constructor() {
    if (typeof window === 'undefined') return;
    const changed = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(STORAGE_PREFIX)) {
        this.revision.update((value) => value + 1);
      }
    };
    window.addEventListener('storage', changed);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', changed));
  }

  async available(): Promise<boolean> {
    try {
      return globalThis.isSecureContext === true &&
        typeof PublicKeyCredential !== 'undefined' &&
        typeof navigator.credentials?.create === 'function' &&
        typeof navigator.credentials?.get === 'function' &&
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  credentialId(uid: string): string | null {
    this.revision();
    try {
      const id = localStorage.getItem(STORAGE_PREFIX + uid);
      return id && id.length % 4 !== 1 && credentialIdPattern.test(id) ? id : null;
    } catch {
      return null;
    }
  }

  save(uid: string, id: string): void {
    localStorage.setItem(STORAGE_PREFIX + uid, id);
    this.revision.update((value) => value + 1);
  }

  disable(uid: string): void {
    localStorage.removeItem(STORAGE_PREFIX + uid);
    this.revision.update((value) => value + 1);
  }

  async create(accountLabel: string, signal: AbortSignal): Promise<string | null> {
    const credential = await navigator.credentials.create({
      signal,
      publicKey: {
        challenge: randomBytes(),
        rp: { name: 'Eventory device unlock' },
        user: { id: randomBytes(), name: accountLabel, displayName: accountLabel },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'discouraged',
          userVerification: 'required',
        },
        attestation: 'none',
        timeout: TIMEOUT_MS,
      },
    });
    return credential instanceof PublicKeyCredential && credential.authenticatorAttachment !== 'cross-platform'
      ? encodeId(credential.rawId)
      : null;
  }

  async verify(id: string, signal: AbortSignal): Promise<boolean> {
    const credential = await navigator.credentials.get({
      signal,
      publicKey: {
        challenge: randomBytes(),
        allowCredentials: [{ id: decodeId(id), type: 'public-key', transports: ['internal'] }],
        userVerification: 'required',
        timeout: TIMEOUT_MS,
      },
    });
    return credential instanceof PublicKeyCredential &&
      credential.authenticatorAttachment !== 'cross-platform' && encodeId(credential.rawId) === id;
  }
}
