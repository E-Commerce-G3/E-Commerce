// Companies and categories for Saif's public pages (P4). Read-only, through the owners'
// services: Amani's CompaniesApi (P6) and Ruaa's CategoryService (P7).
// Both are extra information on a product page, so a failed load gives an empty list;
// `categoriesFailed` / `companiesFailed` tell a form apart from a real empty response.
//
// Refresh policy (integration, 2026-12-09): each stream emits once and completes (pages combine
// them with forkJoin). A result is shared for at most CACHE_MS, so pages opened later re-fetch, and
// `refresh()` drops it at once, for example after an admin edits a category. No real-time sync.
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, defer, of, shareReplay, tap } from 'rxjs';
import type { Category } from '../../models/category';
import type { Company } from '../../models/company';
import { CategoryService } from '../../services/categories-api';
import { CompaniesApi } from '../../services/companies-api';

const CACHE_MS = 30_000;

interface Cached<T> {
  stream: Observable<T>;
  loadedAt: number;
}

@Injectable({ providedIn: 'root' })
export class MarketplaceDirectory {
  private readonly companiesApi = inject(CompaniesApi);
  private readonly categoryService = inject(CategoryService);
  private companiesCache: Cached<Company[]> | null = null;
  private categoriesCache: Cached<Category[]> | null = null;

  readonly companiesFailed = signal(false);
  readonly categoriesFailed = signal(false);

  /** Every company, hidden ones too: product pages still need the seller's name. */
  readonly companies$: Observable<Company[]> = defer(() => {
    if (!fresh(this.companiesCache)) {
      this.companiesCache = cache(this.companiesApi.getCompanies(), this.companiesFailed, () => {
        this.companiesCache = null;
      });
    }
    return this.companiesCache!.stream;
  });

  readonly categories$: Observable<Category[]> = defer(() => {
    if (!fresh(this.categoriesCache)) {
      this.categoriesCache = cache(this.categoryService.getCategories(), this.categoriesFailed, () => {
        this.categoriesCache = null;
      });
    }
    return this.categoriesCache!.stream;
  });

  /** Always re-fetches: forms must offer categories an admin added moments ago. */
  readonly freshCategories$: Observable<Category[]> = defer(() => {
    this.categoriesCache = null;
    return this.categories$;
  });

  /** Drop cached companies and categories; the next subscriber re-fetches. */
  refresh(): void {
    this.companiesCache = null;
    this.categoriesCache = null;
  }
}

function fresh<T>(cached: Cached<T> | null): cached is Cached<T> {
  return !!cached && Date.now() - cached.loadedAt < CACHE_MS;
}

/** A failed load is reported through `failed` and is not cached, so the next page retries. */
function cache<T>(
  request: Observable<T[]>,
  failed: { set(value: boolean): void },
  forget: () => void,
): Cached<T[]> {
  return {
    loadedAt: Date.now(),
    stream: request.pipe(
      tap(() => failed.set(false)),
      catchError(() => {
        failed.set(true);
        forget();
        return of<T[]>([]);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    ),
  };
}

/** Public lists (filters, featured companies, search results) show visible listings only. */
export function visibleCompanies(companies: readonly Company[]): Company[] {
  return companies.filter((c) => c.status === 'visible');
}

/** Product forms and filters list product categories; services use service categories. */
export function categoriesOfType(categories: readonly Category[], type: 'product' | 'service'): Category[] {
  return categories.filter((c) => c.type === type);
}

export function locationsOf(companies: readonly Company[]): string[] {
  return [...new Set(companies.map((c) => c.location.trim()).filter(Boolean))];
}
