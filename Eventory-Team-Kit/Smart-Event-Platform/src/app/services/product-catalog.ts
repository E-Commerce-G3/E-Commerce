import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, defer, map, of, throwError, timeout } from 'rxjs';
import { environment } from '../../environments/environment';

export interface CatalogProduct {
  id: string;
  companyId?: string;
  deliveryProviderId?: string;
  name: string;
  images?: string[];
  offerType: string;
  salePrice: number;
  dailyRentalPrice: number;
  weeklyRentalPrice?: number;
  quantity: number;
  /** { available, availableFrom, availableUntil } (services/product-availability.ts). */
  availability?: unknown;
}

// Temporary read-only Products integration until Saif's service is on this branch.
@Injectable({ providedIn: 'root' })
export class ProductCatalog {
  private readonly http = inject(HttpClient);

  getById(id: string) {
    return defer(() => this.http.get<CatalogProduct>(`${productsUrl()}/${encodeURIComponent(id)}`, { cache: 'no-store' })).pipe(
      timeout(12_000),
      map(product => product?.id === id ? product : null),
      catchError((error: unknown) => isNotFound(error) ? of(null) : throwError(() => error)),
    );
  }

  listByCompany(companyId: string) {
    return defer(() => this.http.get<CatalogProduct[]>(productsUrl(), { params: { companyId }, cache: 'no-store' })).pipe(
      timeout(12_000),
      catchError((error: unknown) => isNotFound(error) ? of([]) : throwError(() => error)),
      map(records => records.filter(record => record?.companyId === companyId)),
    );
  }
}

function productsUrl(): string {
  const base = environment.api.products.trim().replace(/\/+$/, '');
  if (!base) throw new Error('Configure environment.api.products to load products.');
  return `${base}/products`;
}

function isNotFound(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 404;
}
