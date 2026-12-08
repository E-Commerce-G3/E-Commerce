import { inject, Injector } from '@angular/core';
import { type CanActivateChildFn, Router } from '@angular/router';
import type { SessionAccess } from '../services/auth';

function requireAccess(allows: (access: SessionAccess) => boolean): CanActivateChildFn {
  return async (_route, state) => {
    const injector = inject(Injector);
    const router = inject(Router);
    const { AccountAccessError, AuthService } = await import('../services/auth');
    const auth = injector.get(AuthService);
    let reason: string | undefined;

    try {
      const access = await auth.sessionAccess();
      if (access && allows(access)) {
        return true;
      }
      if (access) {
        reason = 'forbidden';
      }
    } catch (error) {
      reason = error instanceof AccountAccessError ? 'inactive' : 'unavailable';
    }

    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url, reason } });
  };
}

export const signedInGuard = requireAccess(() => true);
export const customerGuard = requireAccess(({ account }) => account?.accountType === 'customer');
export const companyGuard = requireAccess(
  ({ account }) => account?.accountType === 'company' || account?.accountType === 'serviceProvider',
);
export const adminGuard = requireAccess(({ isAdmin }) => isAdmin);
