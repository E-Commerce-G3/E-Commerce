import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, defer, firstValueFrom, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { Cart } from '../../models/cart';
import { buildLine, type CartProduct } from './cart-pricing';
import { CartsApi } from '../../services/carts-api';

// Temporary read-only adapter for the cart and checkout until Saif's ProductsApi is available.
@Injectable({ providedIn: 'root' })
export class CommerceCatalog {
  private readonly http = inject(HttpClient);
  private readonly cartsApi = inject(CartsApi);

  async readPurchase(customerId: string) {
    const carts = (await firstValueFrom(this.cartsApi.listByCustomer(customerId)))
      .filter(cart => cart.type === 'sale');
    const products = await this.readFor(carts);
    return carts.flatMap(cart =>
      cart.items.map(item => buildLine(cart, item, carts, products.get(item.productId))),
    );
  }

  async readFor(carts: Cart[]): Promise<Map<string, CartProduct | null>> {
    const productIds = new Set(carts.flatMap(cart => cart.items.map(item => item.productId)));
    return new Map(await Promise.all([...productIds].map(async id => [id, await firstValueFrom(this.getProduct(id))] as const)));
  }

  getProduct(id: string) {
    return defer(() => {
      const base = environment.api.products.trim().replace(/\/+$/, '');
      if (!base) throw new Error('Configure environment.api.products to load cart products.');

      return this.http.get<CartProduct>(`${base}/products/${encodeURIComponent(id)}`).pipe(
        catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
          ? of(null)
          : throwError(() => error)),
      );
    });
  }
}
