import { Injector, inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { readAttempt } from './payment/payment-attempt';
import { CheckoutSession } from './checkout-session';
import { CommerceCatalog } from './commerce-catalog';
import { GuestCart } from './guest-cart';
import { summarizePurchase, quoteSellers } from './checkout/checkout-pricing';
import { stripeAttemptKey, stripeReferencePattern } from './payment/stripe-contract';

export const checkoutRequired: CanActivateFn = async route => {
  const injector = inject(Injector);
  const checkout = inject(CheckoutSession);
  const router = inject(Router);
  const { AuthService } = await import('../../services/auth');
  const uid = (await injector.get(AuthService).ready())?.uid;
  if (!uid) return !!checkout.read('') || router.createUrlTree(['/checkout']);

  // A guest who chose "Place order" and has just signed in: move their checkout to the account.
  if (checkout.read('') && injector.get(GuestCart).pendingPayment()) {
    return (await resumeGuestCheckout(injector, uid)) || router.createUrlTree(['/checkout'], { queryParams: { review: 'payment' } });
  }
  return (!!checkout.read(uid) || !!readAttempt(uid)
    || stripeReferencePattern.test(route.queryParamMap.get('stripe') ?? '')
    || stripeReferencePattern.test(sessionStorage.getItem(stripeAttemptKey(uid)) ?? '')) || router.createUrlTree(['/checkout']);
};

/**
 * Merges the guest cart into the customer's cart and stages the same checkout under their uid.
 * Pays only when the account's cart now prices exactly like the guest checkout; otherwise (items
 * already in the account cart, a price change) the customer reviews the total on checkout first.
 */
async function resumeGuestCheckout(injector: Injector, uid: string): Promise<boolean> {
  const session = injector.get(CheckoutSession);
  const guestCart = injector.get(GuestCart);
  const guest = session.read('');
  const method = guestCart.pendingPayment();
  guestCart.forgetPayment();
  if (!guest || !method) return false;
  try {
    const { AuthService } = await import('../../services/auth');
    const access = await injector.get(AuthService).sessionAccess();
    if (access?.account?.accountType !== 'customer' || access.user.uid !== uid) return false;
    await guestCart.mergeInto(uid);
    const lines = await injector.get(CommerceCatalog).readPurchase(uid);
    const summary = summarizePurchase(lines);
    session.clear();
    if (!summary.valid || JSON.stringify(quoteSellers(summary.sellers)) !== JSON.stringify(quoteSellers(guest.sellers))) {
      return false;
    }
    session.stage({
      ...guest,
      customerId: uid,
      sellers: summary.sellers,
      cartItems: lines.map(line => ({ ...line.item, cartId: line.cart.id })),
      subtotal: summary.subtotal,
      deliveryFee: summary.deliveryFee,
      total: summary.total,
    });
    guestCart.setResume(method);
    return true;
  } catch {
    return false;
  }
}
