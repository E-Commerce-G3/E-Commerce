// Products API — `products` resource. Owner: P4 Saif (SAI-01). Reused by Ahmad, Ghaith, Abdallah, Amani, Ruaa.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewProduct, Product, ProductFilter } from '../models/product';
import { withCustomerPrices } from './delivery-pricing';
import { emptyListOn404, exactMatches, filterParams, notConfigured, resourceUrl } from './mockapi';

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly http = inject(HttpClient);
  private readonly url = resourceUrl(environment.api.products, 'products');

  /** All products, optionally filtered by company, category or offer type. */
  list(filter: ProductFilter = {}): Observable<Product[]> {
    if (!this.url) return notConfigured('products');
    return this.http
      .get<Product[]>(this.url, { params: filterParams(filter) })
      .pipe(
        emptyListOn404<Product>(),
        map((products) => exactMatches(products, filter).sort((a, b) => Number(b.id) - Number(a.id))),
      );
  }

  /** One product. An unknown id errors with HTTP 404. */
  get(id: string): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return this.http.get<Product>(`${this.url}/${encodeURIComponent(id)}`);
  }

  /**
   * Integration 2026-12-09: customer-facing reads. Prices include the delivery partner's 15%
   * (delivery-pricing.ts). Company and admin pages keep list()/get(), which return stored prices.
   */
  listForCustomers(filter: ProductFilter = {}): Observable<Product[]> {
    return this.list(filter).pipe(map((products) => products.map(withCustomerPrices)));
  }

  getForCustomer(id: string): Observable<Product> {
    return this.get(id).pipe(map(withCustomerPrices));
  }

  create(product: NewProduct): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return this.http.post<Product>(this.url, product);
  }

  update(id: string, changes: Partial<NewProduct>): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return this.http.put<Product>(`${this.url}/${encodeURIComponent(id)}`, changes);
  }

  delete(id: string): Observable<Product> {
    if (!this.url) return notConfigured('products');
    return this.http.delete<Product>(`${this.url}/${encodeURIComponent(id)}`);
  }
}
