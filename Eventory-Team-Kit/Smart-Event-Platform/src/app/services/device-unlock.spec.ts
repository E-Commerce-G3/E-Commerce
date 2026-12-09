import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeviceUnlock } from './device-unlock';

describe('native device verification', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reports unsupported and insecure browsers', async () => {
    vi.stubGlobal('isSecureContext', false);
    const unlock = TestBed.inject(DeviceUnlock);
    expect(await unlock.available()).toBe(false);
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('PublicKeyCredential', undefined);
    expect(await unlock.available()).toBe(false);
  });

  it('requires platform user verification and limits assertions to the stored credential', async () => {
    class PlatformCredential {
      static isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
      rawId = Uint8Array.of(255, 254, 253).buffer;
      authenticatorAttachment = 'platform';
    }
    const create = vi.fn().mockResolvedValue(new PlatformCredential());
    const get = vi.fn().mockResolvedValue(new PlatformCredential());
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('PublicKeyCredential', PlatformCredential);
    const savedCredentials = Object.getOwnPropertyDescriptor(navigator, 'credentials');
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: { create, get } });

    try {
      const unlock = TestBed.inject(DeviceUnlock);
      expect(await unlock.available()).toBe(true);
      const signal = new AbortController().signal;
      const id = await unlock.create('test@example.com', signal);
      expect(id).toBe('__79');
      expect(create).toHaveBeenCalledWith(expect.objectContaining({
        signal,
        publicKey: expect.objectContaining({
          authenticatorSelection: expect.objectContaining({
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          }),
        }),
      }));
      await expect(unlock.verify('__79', signal)).resolves.toBe(true);
      expect(get).toHaveBeenCalledWith(expect.objectContaining({
        signal,
        publicKey: expect.objectContaining({
          userVerification: 'required',
          allowCredentials: [{ id: Uint8Array.of(255, 254, 253), type: 'public-key', transports: ['internal'] }],
        }),
      }));
      await expect(unlock.verify('AQID', signal)).resolves.toBe(false);
    } finally {
      if (savedCredentials) {
        Object.defineProperty(navigator, 'credentials', savedCredentials);
      } else {
        Reflect.deleteProperty(navigator, 'credentials');
      }
    }
  });
});
