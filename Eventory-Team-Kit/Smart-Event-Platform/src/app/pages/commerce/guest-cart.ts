import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart, CartItem } from '../../models/cart';
import type { OrderPayment } from '../../models/order';
import { CartsApi } from '../../services/carts-api';

/**
 * Guest checkout (2026-12-09): a signed-out shopper keeps a sale cart in this browser and can go
 * through cart, checkout and payment. Placing the order asks them to sign in; afterwards the guest
 * items move into the account's MockAPI sale cart and the order is placed with the method they chose.
 * A guest never writes to MockAPI: cart records need the Firebase uid (Commerce contract).
 */
const cartKey = 'eventory.guestCart';
const payKey = 'eventory.guestPayMethod';

@Injectable({ providedIn: 'root' })
export class GuestCart {
  private readonly cartsApi = inject(CartsApi);
  private merging: Promise<void> | null = null;
  /** Set when a guest's checkout was moved to their account; payment places the order once. */
  private resumeMethod: OrderPayment['method'] | null = null;

  items(): CartItem[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(cartKey) ?? '[]');
      if (!Array.isArray(value)) return [];
      return value.filter((item): item is CartItem =>
        typeof item?.productId === 'string' && !!item.productId.trim()
        && Number.isSafeInteger(item.quantity) && item.quantity > 0);
    } catch {
      return [];
    }
  }

  /** The guest items as a sale cart, so the existing pricing and stock code reads them unchanged. */
  carts(): Cart[] {
    const items = this.items();
    if (!items.length) return [];
    return [{
      id: 'guest', customerId: '', type: 'sale', rentalDates: null, items,
      quantity: items.reduce((sum, item) => sum + item.quantity, 0), createdAt: '',
    }];
  }

  add(productId: string, quantity: number): void {
    this.save(addItems(this.items(), [{ productId, quantity }]));
  }

  save(items: CartItem[]): void {
    if (items.length) localStorage.setItem(cartKey, JSON.stringify(items));
    else localStorage.removeItem(cartKey);
  }

  /** Remembers the payment method a guest picked before being sent to sign in. */
  rememberPayment(method: OrderPayment['method']): void {
    sessionStorage.setItem(payKey, method);
  }

  pendingPayment(): OrderPayment['method'] | null {
    const value = sessionStorage.getItem(payKey);
    return value === 'mockCard' || value === 'cashOnDelivery' || value === 'stripeSandbox' ? value : null;
  }

  forgetPayment(): void {
    sessionStorage.removeItem(payKey);
  }

  setResume(method: OrderPayment['method'] | null): void {
    this.resumeMethod = method;
  }

  /** The method to pay with right after sign-in, read once. */
  takeResume(): OrderPayment['method'] | null {
    const method = this.resumeMethod;
    this.resumeMethod = null;
    return method;
  }

  /**
   * Moves the guest items into the customer's sale cart (quantities add up for products already
   * there), then clears the guest cart. Concurrent callers share one merge, so nothing doubles.
   */
  mergeInto(customerId: string): Promise<void> {
    if (!customerId || !this.items().length) return Promise.resolve();
    this.merging ??= this.merge(customerId).finally(() => (this.merging = null));
    return this.merging;
  }

  private async merge(customerId: string): Promise<void> {
    const guest = this.items();
    if (!guest.length) return;
    const carts = await firstValueFrom(this.cartsApi.listByCustomer(customerId));
    const cart = carts.find(record => record.type === 'sale');
    const items = addItems(cart?.items ?? [], guest);
    const saved = cart
      ? await firstValueFrom(this.cartsApi.update(cart.id, { type: 'sale', rentalDates: null, items }))
      : await firstValueFrom(this.cartsApi.create({ customerId, type: 'sale', rentalDates: null, items }));
    if (!sameItems(saved.items, items)) throw new Error('The cart merge was not verified.');
    this.save([]);
  }
}

/** Adds quantities line by line, keeping one line per product (Commerce contract). */
export function addItems(base: CartItem[], extra: CartItem[]): CartItem[] {
  const items = base.map(item => ({ ...item }));
  for (const { productId, quantity } of extra) {
    const line = items.find(item => item.productId === productId);
    if (line) line.quantity += quantity;
    else items.push({ productId, quantity });
  }
  return items;
}

function sameItems(left: CartItem[], right: CartItem[]): boolean {
  const key = (items: CartItem[]) => items.map(item => `${item.productId}:${item.quantity}`).sort().join('|');
  return key(left) === key(right);
}
