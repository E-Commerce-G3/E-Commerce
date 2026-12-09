import { inject, Injector } from '@angular/core';
import { type CanActivateChildFn, Router, type UrlTree } from '@angular/router';
import type { SessionAccess } from '../services/auth';

async function checkAccess(
  injector: Injector,
  router: Router,
  allows: (access: SessionAccess) => boolean,
  url: string,
): Promise<true | UrlTree> {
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

  return router.createUrlTree(['/login'], { queryParams: { returnUrl: url, reason } });
}

function requireAccess(allows: (access: SessionAccess) => boolean): CanActivateChildFn {
  return (_route, state) => checkAccess(inject(Injector), inject(Router), allows, state.url);
}

/**
 * Integration 2026-12-09: service providers whose category is Delivery have their own dashboard
 * (/delivery); every other provider uses /provider. A wrong match is sent to the right one.
 */
function requireProvider(kind: 'service' | 'delivery'): CanActivateChildFn {
  return async (_route, state) => {
    const injector = inject(Injector);
    const router = inject(Router);
    const result = await checkAccess(
      injector,
      router,
      ({ account }) => account?.accountType === 'serviceProvider',
      state.url,
    );
    if (result !== true) return result;

    const [{ CurrentCompany }, { DeliveryPartners }] = await Promise.all([
      import('../shared/current-company'),
      import('../services/delivery-partners'),
    ]);
    let delivery = false;
    try {
      const company = await injector.get(CurrentCompany).company();
      delivery = await injector.get(DeliveryPartners).isDeliveryProvider(company);
    } catch {
      // Without the category list the account is treated as a general service provider.
    }
    if (delivery === (kind === 'delivery')) return true;
    return router.createUrlTree([delivery ? '/delivery/dashboard' : '/provider/dashboard']);
  };
}

export const signedInGuard = requireAccess(() => true);
export const customerGuard = requireAccess(({ account }) => account?.accountType === 'customer');
/** Companies sell and rent equipment (pages 41–44, 47–50). */
export const companyGuard = requireAccess(({ account }) => account?.accountType === 'company');
/** Service providers other than delivery (pages 41, 45, 46, 49, 50). */
export const providerGuard = requireProvider('service');
/** Delivery providers: partner requests, deliveries and earnings. */
export const deliveryGuard = requireProvider('delivery');
export const adminGuard = requireAccess(({ isAdmin }) => isAdmin);
