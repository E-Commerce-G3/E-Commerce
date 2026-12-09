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

@Injectable({ providedIn: 'root' })
export class CheckoutSession {
  private current?: { checkout: CheckoutState; expiresAt: number };

  stage(checkout: CheckoutState): void {
    this.current = { checkout, expiresAt: Date.now() + 15 * 60 * 1000 };
  }

  read(customerId: string): CheckoutState | null {
    if (this.current && this.current.expiresAt <= Date.now()) this.clear();
    return this.current?.checkout.customerId === customerId ? this.current.checkout : null;
  }

  clear(): void {
    this.current = undefined;
  }
}
