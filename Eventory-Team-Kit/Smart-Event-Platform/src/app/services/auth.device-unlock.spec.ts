import { TestBed } from '@angular/core/testing';
import { FirebaseError } from 'firebase/app';
import type { User } from 'firebase/auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type AccountRecord, AuthService } from './auth';
import { CameraFaceId } from './camera-face-id';
import { CompanyRegistrationApi } from './company-registration-api';
import { DeviceUnlock } from './device-unlock';
import { UsersApi } from './users-api';

const firebase = vi.hoisted(() => ({
  auth: { currentUser: null as User | null, authStateReady: async () => {} },
  notify: (_user: User | null) => {},
}));

vi.mock('firebase/auth', () => ({
  getAuth: () => firebase.auth,
  onAuthStateChanged: (_auth: unknown, listener: typeof firebase.notify) => {
    firebase.notify = listener;
    listener(firebase.auth.currentUser);
  },
  signOut: async () => setUser(null),
  signInWithEmailAndPassword: async () => {
    const user = makeUser('alice');
    setUser(user);
    return { user };
  },
}));

vi.mock('firebase/database', () => ({
  getDatabase: () => ({}),
  ref: (_database: unknown, path: string) => path,
  get: async (path: string) => {
    const data = path.startsWith('users/') ? account : null;
    return { exists: () => !!data, val: () => data };
  },
}));

function makeUser(uid: string) {
  return {
    uid,
    email: uid + '@example.com',
    getIdToken: vi.fn().mockResolvedValue('test-token'),
  } as unknown as User;
}

function setUser(user: User | null) {
  firebase.auth.currentUser = user;
  firebase.notify(user);
}

const account: AccountRecord = {
  accountType: 'customer',
  status: 'active',
  fullName: 'Alice Example',
  email: 'alice@example.com',
  createdAt: 1,
};

describe('remembered Firebase session device unlock', () => {
  let auth: AuthService;
  let faceId: CameraFaceId;
  let user: User;
  let ids: Map<string, string>;
  let liveAccount: AccountRecord | null;
  let liveAdmin: boolean;
  let device: {
    credentialId: (uid: string) => string | null;
    create: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    disable: ReturnType<typeof vi.fn>;
  };
  const signal = () => new AbortController().signal;

  beforeEach(() => {
    user = makeUser('alice');
    firebase.auth.currentUser = user;
    liveAccount = account;
    liveAdmin = false;
    ids = new Map([['alice', 'alice-credential']]);
    device = {
      credentialId: (uid: string) => ids.get(uid) ?? null,
      create: vi.fn().mockResolvedValue('new-credential'),
      verify: vi.fn().mockResolvedValue(true),
      save: vi.fn((uid: string, id: string) => ids.set(uid, id)),
      disable: vi.fn((uid: string) => ids.delete(uid)),
    };
    vi.stubGlobal('fetch', vi.fn(async (url: URL) => ({
      ok: true,
      json: async () => url.pathname.startsWith('/admins/') ? liveAdmin : liveAccount,
    })));
    TestBed.configureTestingModule({ providers: [
      { provide: DeviceUnlock, useValue: device },
      { provide: UsersApi, useValue: {} },
      { provide: CompanyRegistrationApi, useValue: {} },
    ] });
    auth = TestBed.inject(AuthService);
    faceId = TestBed.inject(CameraFaceId);
  });

  afterEach(() => {
    faceId.remove('alice');
    faceId.clearLock('alice');
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('hides the locked identity and returns fresh role data after platform verification', async () => {
    expect(auth.currentUid()).toBeNull();
    expect(await auth.ready()).toBeNull();
    expect(await auth.sessionAccess()).toBeNull();
    liveAdmin = true;

    const access = await auth.unlockRememberedSession(signal());

    expect(device.verify).toHaveBeenCalledWith('alice-credential', expect.any(AbortSignal));
    expect(user.getIdToken).toHaveBeenCalledWith(true);
    expect(access).toEqual({ user, account, isAdmin: true });
    expect(auth.currentUid()).toBe('alice');
  });

  it('keeps the session locked when platform verification is cancelled', async () => {
    device.verify.mockRejectedValueOnce(new DOMException('Cancelled', 'NotAllowedError'));
    await expect(auth.unlockRememberedSession(signal())).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(auth.deviceLocked()).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('never uses a credential belonging to a different account', async () => {
    setUser(makeUser('bob'));
    expect(await auth.unlockRememberedSession(signal())).toBeNull();
    expect(device.verify).not.toHaveBeenCalled();
    expect(auth.deviceUnlockEnabled()).toBe(false);
  });

  it('rejects a session switch during the device prompt', async () => {
    device.verify.mockImplementationOnce(async () => {
      setUser(makeUser('bob'));
      return true;
    });
    await expect(auth.unlockRememberedSession(signal())).rejects.toThrow(/session ended or changed/i);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('requires normal Firebase login after full logout', async () => {
    await auth.signOut();
    expect(await auth.unlockRememberedSession(signal())).toBeNull();
    expect(device.verify).not.toHaveBeenCalled();

    const access = await auth.signIn('alice@example.com', 'test-password');
    expect(access.user.uid).toBe('alice');
    expect(await auth.sessionAccess()).not.toBeNull();
  });

  it('keeps the gate locked if Firebase rejects an expired session', async () => {
    vi.mocked(user.getIdToken).mockRejectedValueOnce(new FirebaseError('auth/user-token-expired', 'Expired'));
    await expect(auth.unlockRememberedSession(signal())).rejects.toMatchObject({ code: 'auth/user-token-expired' });
    expect(auth.deviceLocked()).toBe(true);
  });

  it.each(['pending', 'suspended'] as const)('rejects a %s account even with a valid platform credential', async (status) => {
    liveAccount = { ...account, status };
    liveAdmin = true;
    await expect(auth.unlockRememberedSession(signal())).rejects.toThrow(
      status === 'pending' ? /awaiting admin approval/i : /suspended/i,
    );
    expect(auth.deviceLocked()).toBe(true);
  });

  it('rejects a revoked admin permission when no regular account exists', async () => {
    liveAccount = null;
    await expect(auth.unlockRememberedSession(signal())).rejects.toThrow(/account setup is incomplete/i);
    expect(auth.deviceLocked()).toBe(true);
  });

  it('checks live status before enrollment and after the platform prompt', async () => {
    ids.clear();
    device.create.mockImplementationOnce(async () => {
      liveAccount = { ...account, status: 'suspended' };
      return 'new-credential';
    });
    await expect(auth.enrollDeviceUnlock(signal())).rejects.toThrow(/suspended/i);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(device.save).not.toHaveBeenCalled();
  });

  it('allows disable only with an unlocked, live Firebase session', async () => {
    await expect(auth.disableDeviceUnlock(signal())).rejects.toThrow(/unlock or log in/i);
    await auth.unlockRememberedSession(signal());
    await auth.disableDeviceUnlock(signal());
    expect(device.disable).toHaveBeenCalledWith('alice');
    expect(ids.has('alice')).toBe(false);
  });

  async function lockWithFaceId() {
    const samples = Array.from({ length: 9 }, () => Array<number>(128).fill(0));
    await auth.unlockRememberedSession(signal());
    faceId.save('alice', samples);
    expect(await auth.logout()).toBe(true);
    expect(auth.currentUser()).toBeNull();
    expect(auth.faceIdLoginAvailable()).toBe(true);
    return samples;
  }

  it('keeps Firebase signed in while locked and checks live access before opening the session', async () => {
    const samples = await lockWithFaceId();
    expect(firebase.auth.currentUser).toBe(user);
    const verify = vi.fn().mockResolvedValue(true);
    expect(await auth.unlockWithFaceId(verify, signal())).toEqual({ user, account, isAdmin: false });
    expect(verify).toHaveBeenCalledWith(samples);
    expect(user.getIdToken).toHaveBeenCalledWith(true);
    expect(auth.currentUser()).toBe(user);
  });

  it('refuses Face ID when the user changes during the scan', async () => {
    await lockWithFaceId();
    await expect(auth.unlockWithFaceId(async () => {
      setUser(makeUser('bob'));
      return true;
    }, signal())).rejects.toThrow(/session ended or changed/i);
  });

  it('refuses Face ID after complete sign-out or while the account is suspended', async () => {
    await lockWithFaceId();
    liveAccount = { ...account, status: 'suspended' };
    const verify = vi.fn().mockResolvedValue(true);
    await expect(auth.unlockWithFaceId(verify, signal())).rejects.toThrow(/suspended/i);
    expect(auth.currentUser()).toBeNull();

    await auth.signOut();
    verify.mockClear();
    await expect(auth.unlockWithFaceId(verify, signal())).rejects.toThrow(/no remembered/i);
    expect(verify).not.toHaveBeenCalled();
  });
});
