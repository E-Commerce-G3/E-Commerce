// Rental view of Saif's `products` (owner P4, SAI-01). Owner of this adapter: P2 Ghaith.
// Reads products only through Saif's ProductsApi; it never writes them.
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, throwError } from 'rxjs';
import { Product } from '../../models/product';
import { ProductsApi } from '../../services/products-api';
import { isRentable } from '../../services/rental-rules';
import { RentalCompanies, RentalCompany, nameOf } from './rental-companies';

/** A product as the rental pages show it. */
export interface RentalProduct extends Omit<Product, 'rentalTerms'> {
  /** From Amani's `companies` (see rental-companies.ts for the fallback). */
  companyName: string;
  /** `products.rentalTerms` is one text; each non-empty line becomes one term. */
  rentalTerms: string[];
}

export function toRentalProduct(
  product: Product,
  companies: Record<string, RentalCompany> = {},
): RentalProduct {
  return {
    ...product,
    images: Array.isArray(product.images) ? product.images : [],
    companyName: nameOf(companies, product.companyId),
    rentalTerms: String(product.rentalTerms ?? '')
      .split(/\r?\n/)
      .map((term) => term.trim())
      .filter(Boolean),
  };
}

/** True when a product can be rented: not sale-only and has a positive daily price. */
export function canRent(product: Pick<Product, 'offerType' | 'dailyRentalPrice'>): boolean {
  return product.offerType !== 'sale' && isRentable(product);
}

@Injectable({ providedIn: 'root' })
export class RentalProducts {
  private readonly productsApi = inject(ProductsApi);
  private readonly companies = inject(RentalCompanies);

  /** One product, or null when the id is unknown (HTTP 404). Other errors pass through. */
  get(id: string): Observable<RentalProduct | null> {
    if (!id) return of(null);
    // Customers see prices with the delivery partner's share (integration 2026-12-09).
    return forkJoin([this.productsApi.getForCustomer(id), this.companies.byId()]).pipe(
      map(([product, companies]) => toRentalProduct(product, companies)),
      catchError((error: unknown) =>
        error instanceof HttpErrorResponse && error.status === 404
          ? of(null)
          : throwError(() => error),
      ),
    );
  }

  /** Every product by id, for pages that list rentals of several products. */
  byId(): Observable<Record<string, RentalProduct>> {
    return forkJoin([this.productsApi.listForCustomers(), this.companies.byId()]).pipe(
      map(([products, companies]) =>
        Object.fromEntries(products.map((p) => [p.id, toRentalProduct(p, companies)])),
      ),
    );
  }

  /** A company's products that can be rented. */
  rentableByCompany(companyId: string): Observable<RentalProduct[]> {
    return forkJoin([this.productsApi.list({ companyId }), this.companies.byId()]).pipe(
      map(([products, companies]) =>
        products.filter(canRent).map((p) => toRentalProduct(p, companies)),
      ),
    );
  }
}
