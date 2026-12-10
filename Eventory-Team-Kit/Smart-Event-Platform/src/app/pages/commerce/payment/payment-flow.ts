import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, timeout, type Observable } from 'rxjs';
import { openDelivery } from '../../../models/delivery';
import type { Cart, CartItem } from '../../../models/cart';
import type { MockPayment, Order } from '../../../models/order';
import { AuthService } from '../../../services/auth';
import { CartsApi } from '../../../services/carts-api';
import { OrdersApi } from '../../../services/orders-api';
import { CheckoutSession, type CheckoutState } from '../checkout-session';
import { matchesCheckout, orderItemSignatures, quoteSellers } from '../checkout/checkout-pricing';
import { requireCustomerSession } from '../cart-identity';
import { CommerceCatalog } from '../commerce-catalog';
import {
  beginAttempt, clearAttempt, readAttempt, saveAttempt,
  type AttemptSeller, type PaymentAttempt,
} from './payment-attempt';

type PaymentResult =
  | { kind: 'retry' | 'checking' | 'cleanup'; message: string }
  | { kind: 'checkout' | 'confirmation'; orderIds: string[]; cartNeedsReview: boolean };

const createRejections = new Set([400, 401, 403, 404, 405, 413, 415, 422, 429]);

@Injectable({ providedIn: 'root' })
export class PaymentFlow {
  private readonly auth = inject(AuthService);
  private readonly sessions = inject(CheckoutSession);
  private readonly catalog = inject(CommerceCatalog);
  private readonly orders = inject(OrdersApi);
  private readonly carts = inject(CartsApi);
  private readonly phase = signal('');
  readonly processing = this.phase.asReadonly();

  async submit(
    customerId: string, method: MockPayment['method'], simulateFailure: boolean, reviewRemaining = false,
  ): Promise<PaymentResult | null> {
    if (this.phase()) return null;

    this.phase.set('Checking your cart and order status…');
    try {
      await requireCustomerSession(this.auth, customerId);
      return await this.run(customerId, method, simulateFailure, reviewRemaining);
    } catch {
      const attempt = readAttempt(customerId);
      if (attempt?.sellers.some(seller => seller.progress.status === 'checking')) {
        return this.uncertain();
      }
      return { kind: 'retry', message: 'We couldn’t verify your checkout. Try again to recover your progress.' };
    } finally {
      this.phase.set('');
    }
  }

  private async run(
    customerId: string, method: MockPayment['method'], simulateFailure: boolean, reviewRemaining: boolean,
  ): Promise<PaymentResult> {
    const checkout = this.sessions.read(customerId);
    let attempt = readAttempt(customerId);

    if (!attempt) {
      if (!checkout || !matchesCheckout(checkout, await this.catalog.readPurchase(customerId))
        || this.sessions.read(customerId) !== checkout) {
        return this.finish(customerId, 'checkout');
      }
      if (simulateFailure) {
        return { kind: 'retry', message: 'The simulated payment failed. Try again when you’re ready.' };
      }
      attempt = beginAttempt(checkout, method);
      saveAttempt(attempt);
    } else {
      await this.reconcile(attempt);
      if (attempt.sellers.some(seller => seller.progress.status === 'checking')) return this.uncertain();

      if (!allConfirmed(attempt) && !attempt.reviewRemaining) {
        const valid = !reviewRemaining && checkout && sameAttemptQuote(attempt, checkout)
          && matchesCheckout(checkout, await this.catalog.readPurchase(customerId));
        if (!valid) {
          attempt.reviewRemaining = true;
          saveAttempt(attempt);
        }
      }
    }

    if (!attempt.reviewRemaining) {
      this.phase.set('Creating your seller orders…');
      for (const seller of attempt.sellers) {
        if (seller.progress.status === 'confirmed') continue;
        if (!checkout || this.sessions.read(customerId) !== checkout) {
          attempt.reviewRemaining = true;
          saveAttempt(attempt);
          break;
        }
        const result = await this.createOrder(attempt, seller, checkout);
        if (result) return result;
      }
    }

    this.phase.set('Updating your cart…');
    try {
      await requireCustomerSession(this.auth, customerId);
      await this.cleanPurchasedItems(attempt);
    } catch {
      return { kind: 'cleanup', message: 'Your confirmed orders are saved. Retry the cart update to finish.' };
    }

    return this.finish(customerId, allConfirmed(attempt) ? 'confirmation' : 'checkout', attempt);
  }

  private async createOrder(
    attempt: PaymentAttempt, seller: AttemptSeller, checkout: CheckoutState,
  ): Promise<PaymentResult | null> {
    await requireCustomerSession(this.auth, attempt.customerId);
    seller.progress = { status: 'checking' };
    saveAttempt(attempt);

    let order: Order;
    try {
      order = await request(this.orders.create({
        customerId: attempt.customerId,
        checkoutRef: attempt.reference,
        items: seller.items,
        totalPrice: seller.total,
        address: checkout.address,
        delivery: seller.deliveryProviderId ? openDelivery(seller.deliveryProviderId, checkout.deliveryAddress,
          seller.subtotal, seller.deliveryFee, checkout.contact) : undefined,
        payment: { method: attempt.method },
        eventId: null,
      }));
    } catch (error) {
      const rejected = error instanceof HttpErrorResponse && createRejections.has(error.status);
      if (rejected) {
        seller.progress = { status: 'ready' };
        saveAttempt(attempt);
      }
      await this.reconcile(attempt);
      if (confirmedOrderId(seller)) return null;
      if (rejected) {
        return { kind: 'retry', message: 'One seller order could not be placed. Retry to continue with the remaining orders.' };
      }
      return this.uncertain();
    }

    if (!matchesOrder(order, attempt, seller)) return this.uncertain();
    seller.progress = { status: 'confirmed', orderId: order.id };
    saveAttempt(attempt);
    return null;
  }

  private async reconcile(attempt: PaymentAttempt): Promise<void> {
    const orders = await request(this.orders.listByCheckout(attempt.customerId, attempt.reference));
    for (const seller of attempt.sellers) {
      const candidates = orders.filter(order => order.items[0]?.companyId === seller.companyId
        && order.items.some(item => seller.items.some(line => line.productId === item.productId)));
      if (!candidates.length) continue;
      if (candidates.length !== 1 || !matchesOrder(candidates[0], attempt, seller)) {
        throw new Error('The recorded seller order could not be verified.');
      }
      seller.progress = { status: 'confirmed', orderId: candidates[0].id };
    }
    saveAttempt(attempt);
  }

  private async cleanPurchasedItems(attempt: PaymentAttempt): Promise<void> {
    const confirmedProducts = new Set(attempt.sellers.filter(seller => seller.progress.status === 'confirmed')
      .flatMap(seller => seller.items.map(item => item.productId)));
    const purchased = attempt.cartItems.filter(item => confirmedProducts.has(item.productId));
    for (const cartId of new Set(purchased.map(item => item.cartId))) {
      if (attempt.cleanedCartIds.includes(cartId)) continue;

      const cart = await this.findCart(cartId);
      if (!cart || cart.customerId !== attempt.customerId || cart.type !== 'sale') {
        if (cart) attempt.cartNeedsReview = true;
        this.markCartClean(attempt, cartId);
        continue;
      }

      let plan = attempt.cleanup?.cartId === cartId ? attempt.cleanup : undefined;
      if (plan) {
        if (sameCartItems(cart.items, plan.after)) {
          this.markCartClean(attempt, cartId);
          continue;
        }
        if (!sameCartItems(cart.items, plan.before)) {
          // A cart edit after an unacknowledged write makes subtraction unsafe.
          attempt.cartNeedsReview = true;
          this.markCartClean(attempt, cartId);
          continue;
        }
      } else {
        const quantities = new Map(purchased.filter(item => item.cartId === cartId)
          .map(item => [item.productId, item.quantity]));
        const after = cart.items.flatMap(item => {
          const quantity = quantities.get(item.productId) ?? 0;
          if (item.quantity < quantity) {
            attempt.cartNeedsReview = true;
            return [item];
          }
          return item.quantity === quantity ? [] : [{ ...item, quantity: item.quantity - quantity }];
        });
        if (sameCartItems(cart.items, after)) {
          this.markCartClean(attempt, cartId);
          continue;
        }
        plan = { cartId, before: cart.items, after };
        attempt.cleanup = plan;
        saveAttempt(attempt);
      }

      if (plan.after.length) {
        const updated = await request(this.carts.update(cartId, { type: 'sale', rentalDates: null, items: plan.after }));
        if (!sameCartItems(updated.items, plan.after)) throw new Error('The cart update was not verified.');
      } else {
        await request(this.carts.delete(cartId));
      }
      this.markCartClean(attempt, cartId);
    }
  }

  private async findCart(id: string): Promise<Cart | null> {
    try {
      return await request(this.carts.getById(id));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) return null;
      throw error;
    }
  }

  private markCartClean(attempt: PaymentAttempt, cartId: string): void {
    attempt.cleanedCartIds.push(cartId);
    attempt.cleanup = undefined;
    saveAttempt(attempt);
  }

  private uncertain(): PaymentResult {
    return {
      kind: 'checking',
      message: 'The seller order response was interrupted. Check its status before continuing.',
    };
  }

  private finish(customerId: string, kind: 'checkout' | 'confirmation', attempt?: PaymentAttempt): PaymentResult {
    if (attempt) clearAttempt(customerId);
    this.sessions.clear();
    return {
      kind,
      orderIds: attempt?.sellers.map(confirmedOrderId).filter(Boolean) ?? [],
      cartNeedsReview: attempt?.cartNeedsReview ?? false,
    };
  }
}

function request<T>(stream: Observable<T>): Promise<T> {
  return firstValueFrom(stream.pipe(timeout(15_000)));
}

function confirmedOrderId(seller: AttemptSeller): string {
  return seller.progress.status === 'confirmed' ? seller.progress.orderId : '';
}

function allConfirmed(attempt: PaymentAttempt): boolean {
  return attempt.sellers.every(seller => seller.progress.status === 'confirmed');
}

function matchesOrder(order: Order, attempt: PaymentAttempt, seller: AttemptSeller): boolean {
  return !!order.id && order.customerId === attempt.customerId && order.checkoutRef === attempt.reference
    && order.payment?.method === attempt.method && order.totalPrice === seller.total
    && (!seller.deliveryProviderId || (order.delivery?.fee === seller.deliveryFee && order.delivery.subtotal === seller.subtotal))
    && JSON.stringify(orderItemSignatures(order.items)) === JSON.stringify(orderItemSignatures(seller.items));
}

function sameAttemptQuote(attempt: PaymentAttempt, checkout: CheckoutState): boolean {
  const items = (lines: CheckoutState['cartItems']) =>
    lines.map(({ cartId, productId, quantity }) => JSON.stringify([cartId, productId, quantity])).sort();
  return JSON.stringify(quoteSellers(attempt.sellers)) === JSON.stringify(quoteSellers(checkout.sellers))
    && JSON.stringify(items(attempt.cartItems)) === JSON.stringify(items(checkout.cartItems));
}

function sameCartItems(left: CartItem[], right: CartItem[]): boolean {
  const items = (values: CartItem[]) => values.map(item => JSON.stringify([item.productId, item.quantity])).sort();
  return JSON.stringify(items(left)) === JSON.stringify(items(right));
}
