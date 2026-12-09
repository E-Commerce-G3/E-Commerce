import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../../../services/auth';
import type { CheckoutState } from '../checkout-session';
import type { StripeCheckoutResult } from './stripe-contract';

@Injectable({ providedIn: 'root' })
export class StripeSandboxApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async enabled(): Promise<boolean> {
    try {
      return (await firstValueFrom(this.http.get<{ enabled: boolean }>('/api/stripe/config').pipe(timeout(3000)))).enabled === true;
    } catch {
      return false;
    }
  }

  async request(action: 'start' | 'status' | 'cancel', reference: string, checkout?: CheckoutState): Promise<StripeCheckoutResult> {
    const user = await this.auth.ready();
    if (!user) throw new Error('Your customer session ended.');
    const token = await user.getIdToken();
    return firstValueFrom(this.http.post<StripeCheckoutResult>('/api/stripe/' + action, {
      reference,
      ...(checkout ? { checkout: {
        address: checkout.address, cartItems: checkout.cartItems, sellers: checkout.sellers,
        subtotal: checkout.subtotal, deliveryFee: checkout.deliveryFee, total: checkout.total,
      } } : {}),
    }, { headers: { Authorization: 'Bearer ' + token } }).pipe(timeout(90_000)));
  }
}
