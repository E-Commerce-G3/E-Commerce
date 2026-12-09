// Runs the action an AI card ends in, through the owners' own services and pages:
// open → navigate; rent → Ghaith's Rental Checkout (validates dates and stock again);
// addToCart → Ahmad's CartsApi, the same way Saif's Product Details page does it (guests: GuestCart).
import { Injectable, Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import type { Cart } from '../../models/cart';
import type { AuthService } from '../../services/auth';
import { CartsApi } from '../../services/carts-api';
import type { AiCardAction } from '../../services/ai-api';

@Injectable({ providedIn: 'root' })
export class AiActions {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly carts = inject(CartsApi);
  /** Fires after an AI card adds to the cart, so a page showing the cart can reload it. */
  readonly cartChanged = new Subject<void>();

  /** Runs the action. Resolves to a message to show (success or a readable problem). */
  async run(action: AiCardAction): Promise<string> {
    switch (action.type) {
      case 'open':
        await this.router.navigateByUrl(action.link);
        return '';
      case 'rent':
        await this.router.navigate(['/rentals/checkout'], {
          queryParams: {
            productId: action.productId,
            startDate: action.startDate,
            endDate: action.endDate,
            quantity: action.quantity,
          },
        });
        return '';
      case 'addToCart':
        return this.addToCart(action.productId, action.quantity);
    }
  }

  private async addToCart(productId: string, quantity: number): Promise<string> {
    if (!Number.isInteger(quantity) || quantity < 1) return 'The quantity must be a whole number of at least 1.';
    // Signed out: the guest cart in this browser (guest checkout), the same as Product Details.
    const { AuthService } = await import('../../services/auth');
    if ((await this.injector.get(AuthService).sessionAccess().catch(() => undefined)) === null) {
      const { GuestCart } = await import('../../pages/commerce/guest-cart');
      this.injector.get(GuestCart).add(productId, quantity);
      this.cartChanged.next();
      return `Added ${quantity} to your cart.`;
    }
    const uid = await this.customerUid();
    if (!uid) return 'Log in with a customer account to add items to your cart.';
    try {
      const carts = await firstValueFrom(this.carts.listByCustomer(uid));
      const cart = carts.find((c): c is Cart & { type: 'sale' } => c.type === 'sale');
      if (cart) {
        const line = cart.items.find((item) => item.productId === productId);
        const items = line
          ? cart.items.map((item) => (item.productId === productId ? { ...item, quantity: item.quantity + quantity } : item))
          : [...cart.items, { productId, quantity }];
        await firstValueFrom(this.carts.update(cart.id, { type: 'sale', rentalDates: null, items }));
      } else {
        await firstValueFrom(
          this.carts.create({ customerId: uid, type: 'sale', rentalDates: null, items: [{ productId, quantity }] }),
        );
      }
      this.cartChanged.next();
      return `Added ${quantity} to your cart.`;
    } catch {
      return 'The item was not added to your cart. Try again.';
    }
  }

  /** Signed-in customer's uid; sends guests to Login. Null for other account types. */
  async customerUid(): Promise<string | null> {
    const { AuthService } = await import('../../services/auth');
    const auth: AuthService = this.injector.get(AuthService);
    const access = await auth.sessionAccess().catch(() => undefined);
    if (access === null) {
      await this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return null;
    }
    if (!access || access.isAdmin || access.account?.accountType !== 'customer') return null;
    return access.user.uid;
  }

  /** Signed-in user's uid of any account type, or null (no redirect). */
  async uid(): Promise<string | null> {
    const { AuthService } = await import('../../services/auth');
    const auth: AuthService = this.injector.get(AuthService);
    return (await auth.ready().catch(() => null))?.uid ?? null;
  }
}
