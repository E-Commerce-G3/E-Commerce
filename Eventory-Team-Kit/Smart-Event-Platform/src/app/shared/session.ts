// Signed-in state for the shared layouts (navbar, sidebars). Owner: Ghaith (P2), shared UI.
// Reads Abdallah's AuthService (ABD-05) but loads it lazily, like his route guards do, so
// Firebase stays out of the first page load.
import { effect, Injectable, Injector, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { AuthService } from '../services/auth';

/** 'loading' until Firebase has restored the browser session. */
export type SessionRole = 'loading' | 'guest' | 'customer' | 'company' | 'serviceProvider' | 'admin';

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
      // Delivery providers are sent on to /delivery by the provider guard.
      case 'serviceProvider':
        return '/provider/dashboard';
      default:
        return null;
    }
  }

  async signOut(): Promise<void> {
    const locked = await (await this.authService()).logout();
    await this.router.navigateByUrl(locked ? '/login' : '/');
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
      effect(() => {
        const user = auth.currentUser();
        const role = auth.role();
        this.name.set(role ? auth.profile()?.fullName || user?.email || '' : '');
        this.role.set(role ?? 'guest');
      }, { injector: this.injector });
    } catch {
      // Without Firebase the site still works for guests.
      this.role.set('guest');
    }
  }

}
