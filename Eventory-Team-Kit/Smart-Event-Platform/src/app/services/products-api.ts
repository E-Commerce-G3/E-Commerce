// Products API — `products` resource. Owner: P4 Saif (SAI-01). Reused by Ahmad, Ghaith, Abdallah, Amani, Ruaa.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, from, Observable, map, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewProduct, Product, ProductFilter } from '../models/product';
import { AuthService } from './auth';
import { DeliveryPartners } from './delivery-partners';
import { emptyListOn404, exactMatches, filterParams, notConfigured, resourceUrl } from './mockapi';

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly auth = inject(AuthService);
  private readonly partners = inject(DeliveryPartners);
  private readonly http = inject(HttpClient);
  private readonly url = resourceUrl(environment.api.products, 'products');

  /** All products, optionally filtered by company, category or offer type. */
  list(filter: ProductFilter = {}): Observable<Product[]> {
    if (!this.url) return notConfigured('products');
    return this.http
      .get<Product[]>(this.url, { params: filterParams(filter), cache: 'no-store' })
      .pipe(
        emptyListOn404<Product>(),
        map((products) => exactMatches(products, filter).sort((a, b) => Number(b.id) - Number(a.id))),
      );
  }

  /** One product. An unknown id errors with HTTP 404. */
  get(id: string): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return this.http.get<Product>(`${this.url}/${encodeURIComponent(id)}`, { cache: 'no-store' });
  }

  /**
   * Catalog prices are merchandise prices. Checkout applies the delivery fee to the subtotal.
   */
  listForCustomers(filter: ProductFilter = {}): Observable<Product[]> {
    return this.list(filter);
  }

  getForCustomer(id: string): Observable<Product> {
    return this.get(id);
  }

  create(product: NewProduct): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return from(this.verifyDelivery(product)).pipe(switchMap(() => this.http.post<Product>(this.url!, product)));
  }

  update(id: string, changes: Partial<NewProduct>): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return from(this.verifyDelivery(changes, id)).pipe(
      switchMap(() => this.http.put<Product>(`${this.url}/${encodeURIComponent(id)}`, changes)),
    );
  }

  updateAsAdmin(id: string, changes: Pick<NewProduct,
    'name' | 'description' | 'quantity' | 'salePrice' | 'dailyRentalPrice' | 'weeklyRentalPrice'>): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return from(this.auth.sessionAccess()).pipe(switchMap(access => {
      if (!access?.isAdmin) throw new Error('Sign in with an administrator account.');
      return this.http.put<Product>(`${this.url}/${encodeURIComponent(id)}`, changes);
    }));
  }

  private async verifyDelivery(changes: Partial<NewProduct>, id?: string): Promise<void> {
    const seller = await this.partners.seller();
    const previous = id ? await firstValueFrom(this.get(id)) : null;
    if ((previous && previous.companyId !== seller.id)
      || ((!previous || changes.companyId !== undefined) && changes.companyId !== seller.id)) {
      throw new Error('This product is unavailable for your company.');
    }
    const approved = await this.partners.approved(seller.id);
    const providerId = changes.deliveryProviderId ?? previous?.deliveryProviderId;
    if (!approved.some(provider => provider.id === providerId)) {
      throw new Error('Choose one of your approved delivery partners.');
    }
  }

  delete(id: string): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return this.http.delete<Product>(`${this.url}/${encodeURIComponent(id)}`);
  }
}
