import { computed, inject, Injectable, InjectionToken, Injector, signal } from '@angular/core';
import { FirebaseError, type FirebaseApp } from 'firebase/app';
import {
  type Auth,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { type Database, get, ref, serverTimestamp, set } from 'firebase/database';
import { firstValueFrom } from 'rxjs';
import { CameraFaceId, CameraFaceIdError, type FaceDescriptor } from './camera-face-id';
import { CompaniesApi } from './companies-api';
import { CompanyRegistrationApi } from './company-registration-api';
import { DeviceUnlock } from './device-unlock';
import { accountUrl, eventoryApp, eventoryAuth, eventoryDatabase } from './firebase-runtime';
import { UsersApi } from './users-api';

const FIREBASE_APP = new InjectionToken<FirebaseApp>('Eventory Firebase App', {
  factory: eventoryApp,
});
const FIREBASE_AUTH = new InjectionToken<Auth>('Firebase Auth', {
  factory: () => eventoryAuth(inject(FIREBASE_APP)),
});
const FIREBASE_DATABASE = new InjectionToken<Database>('Firebase Realtime Database', {
  factory: () => eventoryDatabase(inject(FIREBASE_APP)),
});

export type AccountType = 'customer' | 'company' | 'serviceProvider';
export type AccountStatus = 'active' | 'pending' | 'suspended' | 'rejected';

export interface AccountRecord {
  accountType: AccountType;
  status: AccountStatus;
  fullName: string;
  email: string;
  phone?: string;
  companyName?: string;
  createdAt: number;
}

export interface ListedAccount extends AccountRecord {
  uid: string;
}

/** Public listing details for company and service-provider accounts (stored in MockAPI, not RTDB). */
export interface CompanyDetails {
  city: string;
  description: string;
  logo?: string;
  /** Service providers: the chosen service category (id and name), e.g. Delivery. */
  categoryId?: string;
  categoryName?: string;
}

export interface Registration {
  accountType: AccountType;
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  companyName?: string;
  companyDetails?: CompanyDetails;
  setUpFaceId?: boolean;
}

/** Registration for a user who already signed in with Google but has no Eventory account yet. */
export type CompletedRegistration = Omit<Registration, 'email' | 'password'>;

export interface RegistrationResult {
  status: AccountStatus;
  profileSynced: boolean;
  companyProfile: 'synced' | 'pending' | 'not-required';
  /** Active customers stay signed in; pending accounts are signed out until an admin approves them. */
  signedIn: boolean;
}

export type AccountRole = AccountType | 'admin';

export type GoogleLoginResult =
  | { kind: 'signedIn'; access: SessionAccess }
  | { kind: 'needsRegistration' }
  | { kind: 'cancelled' };

/** Closing or replacing the Google window is the user's choice, not an error. */
const GOOGLE_POPUP_DISMISSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

export class AccountAccessError extends Error {}

export type SessionAccess = {
  user: User;
  account: AccountRecord | null;
  isAdmin: boolean;
};

export function homeForAccount(access: SessionAccess): string {
  if (access.isAdmin) {
    return '/admin/dashboard';
  }

  // Integration 2026-12-09: companies (sell and rent) and service providers have separate
  // dashboards. The provider guard sends delivery providers on to /delivery.
  switch (access.account?.accountType) {
    case 'company':
      return '/company/dashboard';
    case 'serviceProvider':
      return '/provider/dashboard';
    default:
      return '/';
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly injector = inject(Injector);
  private readonly auth = inject(FIREBASE_AUTH);
  private readonly database = inject(FIREBASE_DATABASE);
  private readonly usersApi = inject(UsersApi);
  private readonly companyRegistrationApi = inject(CompanyRegistrationApi);
  private readonly deviceUnlock = inject(DeviceUnlock);
  private readonly faceId = inject(CameraFaceId);
  private readonly user = signal<User | null>(null);
  private readonly account = signal<AccountRecord | null>(null);
  private readonly admin = signal(false);
  private readonly unlockedUser = signal<User | null>(null);

  readonly deviceUnlockEnabled = computed(() => {
    const user = this.user();
    return !!user && !!this.deviceUnlock.credentialId(user.uid);
  });
  readonly deviceLocked = computed(() => {
    const user = this.user();
    return !!user && this.isDeviceLocked(user);
  });
  readonly faceIdLoginAvailable = computed(() => {
    const user = this.user();
    return !!user && !!this.faceId.lockId(user.uid) && !!this.faceId.enrollment(user.uid);
  });
  readonly currentUser = computed(() => this.deviceLocked() ? null : this.user());
  readonly currentUid = computed(() => this.currentUser()?.uid ?? null);
  readonly faceIdEnabled = computed(() => {
    const uid = this.currentUid();
    return !!uid && !!this.faceId.enrollment(uid);
  });
  readonly faceIdSetupRequested = computed(() => {
    const uid = this.currentUid();
    return !!uid && this.faceId.setupRequested(uid);
  });
  /** The signed-in user's RTDB account record (type, status, name), or null. */
  readonly profile = computed(() => this.currentUser() ? this.account() : null);
  readonly role = computed<AccountRole | null>(() => {
    if (this.currentUser() && this.admin()) {
      return 'admin';
    }
    return this.profile()?.accountType ?? null;
  });
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  constructor() {
    onAuthStateChanged(this.auth, (user) => {
      if (this.unlockedUser() !== user) this.unlockedUser.set(null);
      this.account.set(null);
      this.admin.set(false);
      this.user.set(user);
      if (user && !this.isDeviceLocked(user)) void this.loadProfile(user);
    });
  }

  async ready(): Promise<User | null> {
    const user = await this.rememberedSession();
    return user && !this.isDeviceLocked(user) ? user : null;
  }

  private async rememberedSession(): Promise<User | null> {
    await this.auth.authStateReady();
    return this.auth.currentUser;
  }

  private isDeviceLocked(user: User): boolean {
    return !!this.faceId.lockId(user.uid) ||
      (this.unlockedUser() !== user && !!this.deviceUnlock.credentialId(user.uid));
  }

  async readAccount(uid: string): Promise<AccountRecord | null> {
    const snapshot = await get(ref(this.database, `users/${uid}`));
    return snapshot.exists() ? (snapshot.val() as AccountRecord) : null;
  }

  async isAdmin(uid: string): Promise<boolean> {
    const snapshot = await get(ref(this.database, `admins/${uid}`));
    return snapshot.val() === true;
  }

  async sessionAccess(): Promise<SessionAccess | null> {
    const user = await this.ready();
    if (!user) return null;
    const access = await this.readSessionAccess(user);
    return this.isDeviceLocked(user) ? null : access;
  }

  private async readSessionAccess(user: User): Promise<SessionAccess | null> {
    const [account, isAdmin] = await Promise.all([this.readAccount(user.uid), this.isAdmin(user.uid)]);
    if (this.auth.currentUser !== user) {
      return null;
    }
    return this.validateAccess(user, account, isAdmin);
  }

  private validateAccess(user: User, account: AccountRecord | null, isAdmin: boolean): SessionAccess {
    if (account?.status === 'pending') {
      throw new AccountAccessError('Your account is awaiting admin approval.');
    }
    if (account?.status === 'suspended') {
      throw new AccountAccessError('Your account is suspended. Contact the Eventory team.');
    }
    if (account?.status === 'rejected') {
      throw new AccountAccessError('Your application was not approved. Contact the Eventory team.');
    }
    if (account?.status !== 'active' && !(isAdmin && !account)) {
      throw new AccountAccessError('Your account setup is incomplete. Return to registration to finish.');
    }
    return { user, account, isAdmin };
  }

  deviceUnlockAvailable(): Promise<boolean> {
    return this.deviceUnlock.available();
  }

  async enrollDeviceUnlock(signal: AbortSignal): Promise<boolean> {
    const user = await this.ready();
    if (!user || this.deviceUnlock.credentialId(user.uid)) return false;
    await this.liveDeviceAccess(user, signal);
    const id = await this.deviceUnlock.create(user.email ?? 'Eventory account', signal);
    if (!id) return false;
    await this.liveDeviceAccess(user, signal);
    this.unlockedUser.set(user);
    this.deviceUnlock.save(user.uid, id);
    return true;
  }

  async unlockRememberedSession(signal: AbortSignal): Promise<SessionAccess | null> {
    const user = this.auth.currentUser;
    const id = user && this.deviceUnlock.credentialId(user.uid);
    if (!user || !id || !this.isDeviceLocked(user) || !await this.deviceUnlock.verify(id, signal)) {
      return null;
    }
    const access = await this.liveDeviceAccess(user, signal);
    if (this.deviceUnlock.credentialId(user.uid) !== id) return null;
    this.openSession(access);
    return access;
  }

  async enrollFaceId(capture: () => Promise<FaceDescriptor[]>, signal: AbortSignal): Promise<void> {
    const user = await this.ready();
    if (!user) throw new AccountAccessError('Log in before setting up Face ID.');
    await this.liveDeviceAccess(user, signal);
    const { authTime } = await user.getIdTokenResult();
    const verifiedAt = Date.parse(authTime);
    if (!Number.isFinite(verifiedAt) || Date.now() - verifiedAt >= 5 * 60_000) {
      throw new AccountAccessError('Sign out completely and log in again before setting up Face ID.');
    }
    signal.throwIfAborted();
    const descriptors = await capture();
    await this.liveDeviceAccess(user, signal);
    if (this.isDeviceLocked(user)) throw new AccountAccessError('Log in again before setting up Face ID.');
    this.faceId.save(user.uid, descriptors);
    this.dismissFaceIdSetup();
  }

  async unlockWithFaceId(verify: (reference: FaceDescriptor[]) => Promise<boolean>,
    signal: AbortSignal): Promise<SessionAccess> {
    const user = await this.rememberedSession();
    const lock = user && this.faceId.lockId(user.uid);
    const enrollment = user && this.faceId.enrollment(user.uid);
    const reference = enrollment && this.faceId.descriptors(enrollment);
    if (!user || !lock || !reference) {
      throw new AccountAccessError('There’s no remembered Face ID session. Log in with your password or Google.');
    }
    if (!await verify(reference)) {
      throw new CameraFaceIdError('Face ID couldn’t confirm a match for five seconds. Try again or use your password.');
    }
    const access = await this.liveDeviceAccess(user, signal);
    if (this.faceId.lockId(user.uid) !== lock || this.faceId.enrollment(user.uid) !== enrollment) {
      throw new AccountAccessError('Your Face ID session changed. Log in again.');
    }
    this.openSession(access);
    return access;
  }

  removeFaceId(): void {
    const uid = this.currentUid();
    if (uid) this.faceId.remove(uid);
  }

  dismissFaceIdSetup(): void {
    const uid = this.currentUid();
    if (uid && this.faceId.setupRequested(uid)) this.faceId.setSetupRequested(uid, false);
  }

  lockDeviceSession(): void {
    if (this.deviceUnlockEnabled()) this.unlockedUser.set(null);
  }

  async disableDeviceUnlock(signal: AbortSignal): Promise<void> {
    const user = await this.ready();
    if (!user) throw new AccountAccessError('Unlock or log in before turning off device unlock.');
    await this.liveDeviceAccess(user, signal);
    this.deviceUnlock.disable(user.uid);
  }

  private async liveDeviceAccess(user: User, signal: AbortSignal): Promise<SessionAccess> {
    const checkSession = () => {
      signal.throwIfAborted();
      if (this.auth.currentUser !== user) {
        throw new AccountAccessError('Your session ended or changed. Log in again.');
      }
    };
    checkSession();
    const token = await user.getIdToken(true);
    checkSession();
    // The RTDB SDK can fall back to cached snapshots. Unlock requires a live Firebase read.
    const read = async (collection: 'users' | 'admins') => {
      const url = accountUrl(collection, user.uid);
      url.searchParams.set('auth', token);
      const response = await fetch(url, {
        signal,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) throw new AccountAccessError('Couldn’t verify your account. Log in again or check your connection.');
      return response.json();
    };
    const [account, admin] = await Promise.all([read('users'), read('admins')]);
    checkSession();
    return this.validateAccess(user, account, admin === true);
  }

  async signIn(email: string, password: string): Promise<SessionAccess> {
    const { user } = await signInWithEmailAndPassword(this.auth, email, password);
    return this.completeSignIn(user);
  }

  async signInWithPasskey(customToken: string): Promise<SessionAccess> {
    if (await this.rememberedSession()) {
      throw new AccountAccessError('Sign out of your current account before using a passkey.');
    }
    const { user } = await signInWithCustomToken(this.auth, customToken);
    return this.completeSignIn(user);
  }

  private async completeSignIn(user: User): Promise<SessionAccess> {
    try {
      const access = await this.readSessionAccess(user);
      if (!access) {
        throw new AccountAccessError('Your session ended. Please log in again.');
      }
      this.openSession(access);
      return access;
    } catch (error) {
      if (this.auth.currentUser === user) await this.signOut();
      throw error;
    }
  }

  async signOut(): Promise<void> {
    const uid = this.auth.currentUser?.uid;
    await signOut(this.auth);
    if (uid) this.faceId.clearLock(uid);
    this.unlockedUser.set(null);
  }

  login(email: string, password: string): Promise<SessionAccess> {
    return this.signIn(email, password);
  }

  async logout(): Promise<boolean> {
    const user = await this.ready();
    if (user && this.faceId.enrollment(user.uid)) {
      try {
        this.faceId.lock(user.uid);
        this.unlockedUser.set(null);
        return true;
      } catch (error) {
        if (!(error instanceof CameraFaceIdError)) throw error;
      }
    }
    await this.signOut();
    return false;
  }

  /**
   * Sends a Firebase reset email. An unknown email is not reported, so the page can show the same
   * neutral message either way and nobody can probe which emails have accounts.
   */
  async resetPassword(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(this.auth, email);
    } catch (error) {
      if (error instanceof FirebaseError && error.code === 'auth/user-not-found') {
        return;
      }
      throw error;
    }
  }

  /**
   * Google sign-in (popup). A first-time Google user has no RTDB account yet, so they stay signed
   * in and finish on the register page with completeRegistration().
   */
  async loginWithGoogle(): Promise<GoogleLoginResult> {
    let user: User;
    try {
      ({ user } = await signInWithPopup(this.auth, new GoogleAuthProvider()));
    } catch (error) {
      if (error instanceof FirebaseError && GOOGLE_POPUP_DISMISSED.includes(error.code)) {
        return { kind: 'cancelled' };
      }
      throw error;
    }

    const [account, isAdmin] = await Promise.all([this.readAccount(user.uid), this.isAdmin(user.uid)]);
    if (!account && !isAdmin) {
      return { kind: 'needsRegistration' };
    }
    try {
      const access = await this.readSessionAccess(user);
      if (!access) {
        throw new AccountAccessError('Your session ended. Please log in again.');
      }
      this.openSession(access);
      return { kind: 'signedIn', access };
    } catch (error) {
      if (this.auth.currentUser === user) await this.signOut();
      throw error;
    }
  }

  /** True when someone is signed in (for example with Google) but has no Eventory account yet. */
  async needsAccountSetup(): Promise<boolean> {
    const user = await this.ready();
    if (!user) {
      return false;
    }
    const [account, isAdmin] = await Promise.all([this.readAccount(user.uid), this.isAdmin(user.uid)]);
    return !account && !isAdmin;
  }

  /** Finishes registration for the signed-in user who has no account record (Google sign-in). */
  async completeRegistration(input: CompletedRegistration): Promise<RegistrationResult> {
    const user = await this.ready();
    if (!user?.email) {
      throw new AccountAccessError('Sign in with Google again to finish creating your account.');
    }
    return this.finishRegistration(user, { ...input, email: user.email, password: '' });
  }

  /**
   * Changes the signed-in user's Firebase password. Firebase requires a recent sign-in, so the
   * current password is checked first. Nothing is stored outside Firebase Authentication.
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.ready();
    if (!user?.email) {
      throw new AccountAccessError('Your session ended. Please log in again.');
    }
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, newPassword);
  }

  async listAccounts(): Promise<ListedAccount[]> {
    const access = await this.sessionAccess();
    if (!access?.isAdmin) {
      throw new AccountAccessError('Only an administrator can list accounts.');
    }

    const snapshot = await get(ref(this.database, 'users'));
    if (this.auth.currentUser?.uid !== access.user.uid) {
      throw new AccountAccessError('Your session ended. Please log in again.');
    }

    const accounts = (snapshot.val() ?? {}) as Record<string, AccountRecord>;
    return Object.entries(accounts).map(([uid, account]) => ({ ...account, uid }));
  }

  async updateAccountStatus(uid: string, status: AccountStatus): Promise<{ listingIssue?: string }> {
    const access = await this.sessionAccess();
    if (!access?.isAdmin) {
      throw new AccountAccessError('Only an administrator can change account status.');
    }
    const account = await this.readAccount(uid);
    if (!account) throw new AccountAccessError('The account is no longer available.');
    await set(ref(this.database, `users/${uid}/status`), status);
    if (account.accountType === 'customer' || account.status === status) return {};

    try {
      const companies = this.injector.get(CompaniesApi);
      const profiles = await firstValueFrom(companies.getCompaniesByUserId(uid));
      if (profiles.length !== 1) {
        return { listingIssue: 'The account was updated, but it needs exactly one linked business listing to publish.' };
      }
      const profile = profiles[0];
      const visibility = status === 'active' ? 'visible' : 'hidden';
      if (profile.status !== visibility) {
        const saved = await firstValueFrom(companies.setVisibility(profile.id, visibility));
        if (saved.status !== visibility) throw new Error('The listing update was not saved.');
      }
      return {};
    } catch {
      return { listingIssue: 'The account was updated. Check its listing visibility in Manage Companies and retry there.' };
    }
  }

  async register(input: Registration): Promise<RegistrationResult> {
    if (await this.rememberedSession()) {
      throw new AccountAccessError('Sign out of your current account before registering another one.');
    }

    let user: User;
    try {
      ({ user } = await createUserWithEmailAndPassword(this.auth, input.email, input.password));
    } catch (error) {
      if (!(error instanceof FirebaseError) || error.code !== 'auth/email-already-in-use') {
        throw error;
      }

      // A user with valid credentials can finish a previous, partially completed registration.
      ({ user } = await signInWithEmailAndPassword(this.auth, input.email, input.password));
    }

    return this.finishRegistration(user, input);
  }

  /**
   * Writes the RTDB account, the MockAPI profile and (for businesses) the hidden company listing.
   * Each step can be retried: existing records are reused, never duplicated.
   */
  private async finishRegistration(user: User, input: Registration): Promise<RegistrationResult> {
    let keepSession = false;
    try {
      let account = await this.readAccount(user.uid);
      if (account && account.accountType !== input.accountType) {
        throw new AccountAccessError('Choose the account type you used when you first registered.');
      }

      if (!account) {
        const status = input.accountType === 'customer' ? 'active' : 'pending';
        await set(ref(this.database, `users/${user.uid}`), {
          accountType: input.accountType,
          status,
          fullName: input.fullName,
          email: user.email ?? input.email,
          ...(input.phone ? { phone: input.phone } : {}),
          ...(input.companyName ? { companyName: input.companyName } : {}),
          createdAt: serverTimestamp(),
        });
        account = await this.readAccount(user.uid);
        if (!account) {
          throw new AccountAccessError('Account details could not be confirmed. Submit again to retry.');
        }
      }
      if (account.status === 'suspended') {
        throw new AccountAccessError('Your account is suspended. Contact the Eventory team.');
      }
      if (account.status === 'rejected') {
        throw new AccountAccessError('Your application was not approved. Contact the Eventory team.');
      }

      let profileSynced = false;
      try {
        if (this.usersApi.configured) {
          await this.usersApi.create({
            firebaseUid: user.uid,
            name: account.fullName,
            email: account.email,
            phone: account.phone ?? '',
            addresses: [],
          });
          profileSynced = true;
        }
      } catch {
        // The Firebase account remains usable and registration can retry the profile sync.
      }

      let companyProfile: RegistrationResult['companyProfile'] = 'not-required';
      if (account.accountType !== 'customer') {
        companyProfile = 'pending';
        const name = account.companyName?.trim() || input.companyName?.trim();
        if (profileSynced && name) {
          try {
            const synced = await this.companyRegistrationApi.ensureProfile({
              userId: user.uid,
              name,
              email: account.email,
              phone: account.phone,
              location: input.companyDetails?.city,
              description: input.companyDetails?.description,
              logo: input.companyDetails?.logo,
              categoryId: account.accountType === 'serviceProvider' ? input.companyDetails?.categoryId : undefined,
              type: account.accountType === 'serviceProvider' ? input.companyDetails?.categoryName : undefined,
            });
            if (synced) {
              companyProfile = 'synced';
            }
          } catch {
            // The same Firebase account can retry without replacing an existing listing.
          }
        }
      }

      keepSession = account.status === 'active';
      if (keepSession) {
        this.faceId.clearLock(user.uid);
        this.unlockedUser.set(user);
        // The sign-in listener read the profile before the account record existed.
        await this.loadProfile(user);
      } else if (account.status === 'pending' && input.setUpFaceId) {
        try {
          this.faceId.setSetupRequested(user.uid, true);
        } catch (error) {
          if (!(error instanceof CameraFaceIdError)) throw error;
          // Browser storage can be unavailable. This cannot undo a completed registration.
        }
      }
      return { status: account.status, profileSynced, companyProfile, signedIn: keepSession };
    } finally {
      if (!keepSession) {
        await this.signOut();
      }
    }
  }

  private async loadProfile(user: User | null): Promise<void> {
    if (!user) {
      this.account.set(null);
      this.admin.set(false);
      return;
    }
    try {
      const [account, isAdmin] = await Promise.all([this.readAccount(user.uid), this.isAdmin(user.uid)]);
      if (this.auth.currentUser === user) {
        this.account.set(account);
        this.admin.set(isAdmin);
      }
    } catch {
      // Reading the profile is extra information; guards still check access themselves.
      if (this.auth.currentUser === user) {
        this.account.set(null);
        this.admin.set(false);
      }
    }
  }

  private openSession(access: SessionAccess): void {
    this.account.set(access.account);
    this.admin.set(access.isAdmin);
    this.unlockedUser.set(access.user);
    this.faceId.clearLock(access.user.uid);
  }
}
