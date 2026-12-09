import { Injector, inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { readAttempt } from './payment/payment-attempt';
import { CheckoutSession } from './checkout-session';

export const checkoutRequired: CanActivateFn = async () => {
  const injector = inject(Injector);
  const checkout = inject(CheckoutSession);
  const router = inject(Router);
  const { AuthService } = await import('../../services/auth');
  const uid = (await injector.get(AuthService).ready())?.uid;
  return (!!uid && (!!checkout.read(uid) || !!readAttempt(uid))) || router.createUrlTree(['/checkout']);
};
