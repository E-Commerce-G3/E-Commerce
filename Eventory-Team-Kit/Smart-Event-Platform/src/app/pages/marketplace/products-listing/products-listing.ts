import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { Product } from '../../../models/product';
import { Review } from '../../../models/review';
import { ProductsApi } from '../../../services/products-api';
import { InventoryApi } from '../../../services/inventory-api';
import type { InventoryBalance } from '../../../services/inventory-stock';
import { ReviewsApi, averageRating } from '../../../services/reviews-api';
import { MoneyPipe } from '../../../shared/i18n/locale';
import {
  IconName,
  RailItem,
  UiCategoryRail,
  UiEmptyState,
  UiIcon,
  UiListingCard,
  UiSheet,
  UiLoadMore,
  UiSkeletonGrid,
  growingList,
} from '../../../shared/ui';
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
  productListingAvailability,
} from './product-filters';

// Page 06 — Products Listing. Owner: P4 — Saif. Task: SAI-03 in tasks/saif.md.
// The brief's "date" filter is not built: availability by date needs the team's decision on
// `products.availability` and Ghaith's rentals.
@Component({
  selector: 'app-products-listing',
  imports: [MoneyPipe, RouterLink, UiCategoryRail, UiEmptyState, UiIcon, UiListingCard, UiLoadMore, UiSheet, UiSkeletonGrid],
  templateUrl: './products-listing.html',
  styleUrls: ['./products-listing.css'],
})
export class ProductsListing {
  private readonly productsApi = inject(ProductsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(MarketplaceDirectory);

  protected readonly offerLabel = offerLabel;
  protected readonly categories = signal<Category[]>([]);
  /** Category rail items (view only): "All" plus each equipment category with a matching icon. */
  protected readonly railItems = computed<RailItem[]>(() => [
    { key: 'all', label: 'All', icon: 'grid' },
    ...this.categories().map((c) => ({ key: c.id, label: c.name, icon: categoryIcon(c.name) })),
  ]);
  private readonly allCompanies = signal<Company[]>([]);
  protected readonly companies = computed(() => visibleCompanies(this.allCompanies()));
  protected readonly locations = computed(() => locationsOf(this.companies()));
  protected readonly ratings = Array.from({ length: MAX_RATING - 1 }, (_, i) => MAX_RATING - 1 - i);

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  protected readonly filters = signal<Filters>(NO_FILTERS);
  protected readonly filtersOpen = signal(false);
  private readonly products = signal<ListingProduct[]>([]);
  protected readonly results = computed(() => applyFilters(this.products(), this.filters()));
  /** First 12 results, then 12 more per "Show more" (resets when the filters change). */
  protected readonly shownResults = growingList(this.results, 12);
  protected readonly priceError = computed(() => badPriceRange(this.filters()));
  /** Filters set inside the filter sheet (category and sale/rent have their own controls). */
  protected readonly activeCount = computed(() => {
    const f = this.filters();
    return [f.minPrice !== null || f.maxPrice !== null, f.companyId, f.location, f.minRating].filter(Boolean).length;
  });

  constructor() {
    // A link can open the page on one category (?category=34, used by the home page's category tiles).
    const category = inject(ActivatedRoute).snapshot.queryParamMap.get('category');
    if (category) this.filters.update((f) => ({ ...f, categoryId: category }));
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      catalog: this.productsApi.listForCustomers().pipe(
        switchMap((products) => this.inventory.readForProducts(products).pipe(
          map((balances) => ({ products, balances })),
          catchError(() => of({ products, balances: new Map<string, InventoryBalance>() })),
        )),
      ),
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
        next: ({ catalog: { products, balances }, reviews, companies, categories }) => {
          this.allCompanies.set(companies);
          this.categories.set(categoriesOfType(categories, 'product'));
          this.products.set(products.map((p) => this.toListing(p, reviews, companies, balances.get(p.id))));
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

  private toListing(p: Product, reviews: Review[], companies: readonly Company[], balance?: InventoryBalance): ListingProduct {
    const company = companies.find((c) => c.id === p.companyId);
    return {
      ...p,
      companyName: company?.name ?? 'Unknown company',
      location: company?.location ?? '',
      rating: averageRating(reviews.filter((r) => r.targetId === p.id)),
      ...productListingAvailability(p, balance),
    };
  }
}

/** Picks a line icon for an equipment category from its name (display only). */
export function categoryIcon(name: string): IconName {
  const n = name.toLowerCase();
  if (/chair|furniture|table|seat/.test(n)) return 'chair';
  if (/sound|audio|speaker|music|dj/.test(n)) return 'speaker';
  if (/light/.test(n)) return 'light';
  if (/screen|display|projector|led/.test(n)) return 'screen';
  if (/stage|platform|exhibition|truss/.test(n)) return 'stage';
  if (/tent|canopy|shade|outdoor/.test(n)) return 'tent';
  if (/decor|flower|styling|balloon/.test(n)) return 'flower';
  if (/camera|photo|video/.test(n)) return 'camera';
  if (/kitchen|catering|food|buffet/.test(n)) return 'catering';
  if (/power|generator|electric/.test(n)) return 'sparkles';
  return 'box';
}
