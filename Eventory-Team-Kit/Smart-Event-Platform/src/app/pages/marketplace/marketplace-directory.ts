// Companies and categories for Saif's public pages (P4). Read-only, through the owners'
// services: Amani's CompaniesApi (P6) and Ruaa's CategoryService (P7).
// Both are extra information on a product page, so a failed load gives an empty list.
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';
import type { Category } from '../../models/category';
import type { Company } from '../../models/company';
import { CategoryService } from '../../services/categories-api';
import { CompaniesApi } from '../../services/companies-api';

@Injectable({ providedIn: 'root' })
export class MarketplaceDirectory {
  private readonly companiesApi = inject(CompaniesApi);
  private readonly categoryService = inject(CategoryService);

  /** Every company, hidden ones too: product pages still need the seller's name. */
  readonly companies$: Observable<Company[]> = this.companiesApi.getCompanies().pipe(
    catchError(() => of<Company[]>([])),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly categories$: Observable<Category[]> = this.categoryService.getCategories().pipe(
    catchError(() => of<Category[]>([])),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
}

/** Public lists (filters, featured companies, search results) show visible listings only. */
export function visibleCompanies(companies: readonly Company[]): Company[] {
  return companies.filter((c) => c.status === 'visible');
}

export function locationsOf(companies: readonly Company[]): string[] {
  return [...new Set(companies.map((c) => c.location.trim()).filter(Boolean))];
}
