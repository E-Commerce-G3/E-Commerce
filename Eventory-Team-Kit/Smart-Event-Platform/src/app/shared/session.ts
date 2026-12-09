// Signed-in state for the shared layouts (navbar, sidebars). Owner: Ghaith (P2), shared UI.
// Reads Abdallah's AuthService (ABD-05) but loads it lazily, like his route guards do, so
// Firebase stays out of the first page load.
import { Injectable, Injector, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { AuthService } from '../services/auth';

/** 'loading' until Firebase has restored the browser session. */
export type SessionRole = 'loading' | 'guest' | 'customer' | 'company' | 'admin';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private auth?: Promise<AuthService>;

  readonly role = signal<SessionRole>('loading');
  readonly name = signal('');

  constructor() {
    void this.start();
  }

  /** Where "Dashboard" should go for this account. */
  dashboardLink(): string | null {
    switch (this.role()) {
      case 'admin':
        return '/admin/dashboard';
      case 'company':
        return '/company/dashboard';
      default:
        return null;
    }
  }

  async signOut(): Promise<void> {
    await (await this.authService()).signOut();
    await this.router.navigateByUrl('/');
  }

  private authService(): Promise<AuthService> {
    this.auth ??= import('../services/auth').then(({ AuthService }) =>
      this.injector.get(AuthService),
    );
    return this.auth;
  }

  private async start(): Promise<void> {
    try {
      const auth = await this.authService();
      await auth.ready();
      // Firebase calls this on sign-in, sign-out and session restore.
      const { onAuthStateChanged, getAuth } = await import('firebase/auth');
      const { getApp } = await import('firebase/app');
      const firebaseAuth = getAuth(getApp());
      onAuthStateChanged(firebaseAuth, (user) => void this.refresh(auth, user?.uid ?? null, user?.email ?? ''));
    } catch {
      // Without Firebase the site still works for guests.
      this.role.set('guest');
    }
  }

  private async refresh(auth: AuthService, uid: string | null, email: string): Promise<void> {
    if (!uid) {
      this.role.set('guest');
      this.name.set('');
      return;
    }
    const [account, isAdmin] = await Promise.all([
      auth.readAccount(uid).catch(() => null),
      auth.isAdmin(uid).catch(() => false),
    ]);
    if (auth.currentUser()?.uid !== uid) return; // signed out or switched meanwhile
    this.name.set(account?.fullName || email);
    this.role.set(
      isAdmin
        ? 'admin'
        : account?.accountType === 'customer'
          ? 'customer'
          : account
            ? 'company'
            : 'guest',
    );
  }
}
