import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Product } from '../../../models/product';
import { Review } from '../../../models/review';
import { ProductsApi } from '../../../services/products-api';
import { ReviewsApi, averageRating } from '../../../services/reviews-api';
import { Reveal } from '../../saif-reveal';
import { MoneyPipe } from '../../../shared/i18n/locale';
import {
  MAX_RATING,
  offerLabel,
  PRODUCT_TARGET_TYPE,
} from '../../company/company-manage-products/product-options';
import type { Category } from '../../../models/category';
import type { Company } from '../../../models/company';
import { MarketplaceDirectory, categoriesOfType, locationsOf, visibleCompanies } from '../marketplace-directory';
import {
  Filters,
  ListingProduct,
  NO_FILTERS,
  applyFilters,
  badPriceRange,
} from './product-filters';

// Page 06 — Products Listing. Owner: P4 — Saif. Task: SAI-03 in tasks/saif.md.
// The brief's "date" filter is not built: availability by date needs the team's decision on
// `products.availability` and Ghaith's rentals.
@Component({
  selector: 'app-products-listing',
  imports: [RouterLink, Reveal, MoneyPipe],
  templateUrl: './products-listing.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './products-listing.css'],
})
export class ProductsListing {
  private readonly productsApi = inject(ProductsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(MarketplaceDirectory);

  protected readonly offerLabel = offerLabel;
  protected readonly categories = signal<Category[]>([]);
  private readonly allCompanies = signal<Company[]>([]);
  protected readonly companies = computed(() => visibleCompanies(this.allCompanies()));
  protected readonly locations = computed(() => locationsOf(this.companies()));
  protected readonly ratings = Array.from({ length: MAX_RATING - 1 }, (_, i) => MAX_RATING - 1 - i);

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  protected readonly filters = signal<Filters>(NO_FILTERS);
  protected readonly filtersOpen = signal(false);
  private readonly products = signal<ListingProduct[]>([]);
  protected readonly results = computed(() => applyFilters(this.products(), this.filters()));
  protected readonly priceError = computed(() => badPriceRange(this.filters()));
  /** Filters set inside the filter sheet (category and sale/rent have their own controls). */
  protected readonly activeCount = computed(() => {
    const f = this.filters();
    return [f.minPrice !== null || f.maxPrice !== null, f.companyId, f.location, f.minRating].filter(Boolean).length;
  });
  protected readonly brokenImages = signal<ReadonlySet<string>>(new Set());

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      products: this.productsApi.listForCustomers(),
      // Ratings are extra information: the grid still works when reviews fail.
      reviews: this.reviewsApi
        .list({ targetType: PRODUCT_TARGET_TYPE })
        .pipe(catchError(() => of<Review[]>([]))),
      // Amani's companies and Ruaa's categories (empty lists when they fail).
      companies: this.directory.companies$,
      categories: this.directory.categories$,
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ products, reviews, companies, categories }) => {
          this.allCompanies.set(companies);
          this.categories.set(categoriesOfType(categories, 'product'));
          this.products.set(products.map((p) => this.toListing(p, reviews, companies)));
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected set<K extends keyof Filters>(key: K, value: Filters[K]): void {
    this.filters.update((f) => ({ ...f, [key]: value }));
  }

  protected text(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected number(event: Event): number | null {
    const value = this.text(event);
    return value === '' ? null : Number(value);
  }

  protected offer(event: Event): Filters['offer'] {
    return this.text(event) as Filters['offer'];
  }

  protected reset(): void {
    this.filters.set(NO_FILTERS);
  }

  protected imageFailed(id: string): void {
    this.brokenImages.update((ids) => new Set(ids).add(id));
  }

  private toListing(p: Product, reviews: Review[], companies: readonly Company[]): ListingProduct {
    const company = companies.find((c) => c.id === p.companyId);
    // TBD (team decision): `availability` is read as { available: boolean }.
    const flag = (p.availability as { available?: boolean } | null)?.available;
    return {
      ...p,
      companyName: company?.name ?? 'Unknown company',
      location: company?.location ?? '',
      rating: averageRating(reviews.filter((r) => r.targetId === p.id)),
      available: flag !== false && Number(p.quantity) > 0,
    };
  }
}
