import { Injectable } from '@angular/core';
import type { CartItem } from '../../models/cart';
import type { DeliveryAddress } from '../../models/delivery';
import type { OrderAddress, OrderItem } from '../../models/order';

export interface CheckoutSeller {
  companyId: string;
  deliveryProviderId?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export interface CheckoutState {
  customerId: string;
  contact: { fullName: string; email: string; phone: string };
  address: OrderAddress;
  deliveryAddress: DeliveryAddress;
  sellers: CheckoutSeller[];
  cartItems: (CartItem & { cartId: string })[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

/** A guest's staged checkout is also kept in this tab's sessionStorage, so it survives signing in. */
const guestKey = 'eventory.guestCheckout';

@Injectable({ providedIn: 'root' })
export class CheckoutSession {
  private current?: { checkout: CheckoutState; expiresAt: number };

  stage(checkout: CheckoutState): void {
    this.current = { checkout, expiresAt: Date.now() + 15 * 60 * 1000 };
    if (checkout.customerId) sessionStorage.removeItem(guestKey);
    else sessionStorage.setItem(guestKey, JSON.stringify(this.current));
  }

  read(customerId: string): CheckoutState | null {
    if (!this.current) this.current = readGuest();
    if (this.current && this.current.expiresAt <= Date.now()) this.clear();
    return this.current?.checkout.customerId === customerId ? this.current.checkout : null;
  }

  clear(): void {
    this.current = undefined;
    sessionStorage.removeItem(guestKey);
  }
}

function readGuest(): { checkout: CheckoutState; expiresAt: number } | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(guestKey) ?? 'null');
    return value?.checkout?.customerId === '' && typeof value.expiresAt === 'number' ? value : undefined;
  } catch {
    return undefined;
  }
}
