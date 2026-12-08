import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { cartTestParams, getCartTestUid } from './cart-identity';
import { CheckoutSession } from './checkout-session';

export const checkoutRequired: CanActivateFn = route => {
  const customerId = getCartTestUid(route.queryParamMap.get('cartTestUid'));
  return !!inject(CheckoutSession).read(customerId) || inject(Router).createUrlTree(['/checkout'], {
    queryParams: cartTestParams(customerId),
  });
};
