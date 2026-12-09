import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { FirebaseError, type FirebaseApp, initializeApp } from 'firebase/app';
import {
  type Auth,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  reauthenticateWithCredential,
  updatePassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { type Database, get, getDatabase, ref, serverTimestamp, set } from 'firebase/database';
import firebaseConfig from '../../../firebase/web-config.json';
import { CompanyRegistrationApi } from './company-registration-api';
import { UsersApi } from './users-api';

const FIREBASE_APP = new InjectionToken<FirebaseApp>('Eventory Firebase App', {
  factory: () => initializeApp(firebaseConfig),
});
const FIREBASE_AUTH = new InjectionToken<Auth>('Firebase Auth', {
  factory: () => getAuth(inject(FIREBASE_APP)),
});
const FIREBASE_DATABASE = new InjectionToken<Database>('Firebase Realtime Database', {
  factory: () => getDatabase(inject(FIREBASE_APP)),
});

export type AccountType = 'customer' | 'company' | 'serviceProvider';
export type AccountStatus = 'active' | 'pending' | 'suspended';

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

export interface Registration {
  accountType: AccountType;
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  companyName?: string;
}

export interface RegistrationResult {
  status: AccountStatus;
  profileSynced: boolean;
  companyProfile: 'synced' | 'pending' | 'not-required';
}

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

  return access.account?.accountType === 'customer' ? '/' : '/company/dashboard';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(FIREBASE_AUTH);
  private readonly database = inject(FIREBASE_DATABASE);
  private readonly usersApi = inject(UsersApi);
  private readonly companyRegistrationApi = inject(CompanyRegistrationApi);
  private readonly user = signal<User | null>(null);

  readonly currentUser = this.user.asReadonly();
  readonly currentUid = computed(() => this.currentUser()?.uid ?? null);

  constructor() {
    onAuthStateChanged(this.auth, (user) => this.user.set(user));
  }

  async ready(): Promise<User | null> {
    await this.auth.authStateReady();
    return this.auth.currentUser;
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
    if (!user) {
      return null;
    }

    const [account, isAdmin] = await Promise.all([this.readAccount(user.uid), this.isAdmin(user.uid)]);
    if (this.auth.currentUser?.uid !== user.uid) {
      return null;
    }
    if (account?.status === 'pending') {
      throw new AccountAccessError('Your account is awaiting admin approval.');
    }
    if (account?.status === 'suspended') {
      throw new AccountAccessError('Your account is suspended. Contact the Eventory team.');
    }
    if (account?.status !== 'active' && !(isAdmin && !account)) {
      throw new AccountAccessError('Your account setup is incomplete. Return to registration to finish.');
    }
    return { user, account, isAdmin };
  }

  async signIn(email: string, password: string): Promise<SessionAccess> {
    await signInWithEmailAndPassword(this.auth, email, password);
    try {
      const access = await this.sessionAccess();
      if (!access) {
        throw new AccountAccessError('Your session ended. Please log in again.');
      }
      return access;
    } catch (error) {
      await this.signOut();
      throw error;
    }
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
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

  async updateAccountStatus(uid: string, status: AccountStatus): Promise<void> {
    const access = await this.sessionAccess();
    if (!access?.isAdmin) {
      throw new AccountAccessError('Only an administrator can change account status.');
    }
    await set(ref(this.database, `users/${uid}/status`), status);
  }

  async register(input: Registration): Promise<RegistrationResult> {
    if (await this.ready()) {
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
            });
            if (synced) {
              companyProfile = 'synced';
            }
          } catch {
            // The same Firebase account can retry without replacing an existing listing.
          }
        }
      }

      return { status: account.status, profileSynced, companyProfile };
    } finally {
      await this.signOut();
    }
  }
}
