import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, forkJoin, map, of, switchMap } from 'rxjs';
import { Product } from '../../../models/product';
import { AiError, imageFileToDataUrl } from '../../../services/ai-api';
import { AiApiB, type VisualSearchResult } from '../../../services/ai-api.b';
import { AiCards } from '../../../shared/ai/ai-cards';
import { Review } from '../../../models/review';
import { CateringApi } from '../../../services/catering-api';
import { ProductsApi } from '../../../services/products-api';
import { InventoryApi } from '../../../services/inventory-api';
import type { InventoryBalance } from '../../../services/inventory-stock';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import { ReviewsApi, averageRating } from '../../../services/reviews-api';
import { Reveal } from '../../saif-reveal';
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
} from '../products-listing/product-filters';

type ResultType = 'products' | 'services' | 'companies';
type Sort = '' | 'priceLow' | 'priceHigh' | 'rating' | 'popularity';
type Result = ListingProduct & { reviewCount: number };
/** A service, venue or catering listing from Lujain's catalog services (P5). */
interface CatalogResult {
  key: string;
  kind: 'Service' | 'Venue' | 'Catering';
  route: string[];
  name: string;
  text: string;
  location: string;
  price: number;
  priceLabel: string;
}

const PAGE = 24;

/** Every word of the query appears somewhere in the texts. */
function matches(query: string, ...texts: string[]): boolean {
  const haystack = texts.join(' ').toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/** Sale price, or the daily rental price for rent-only (or when searching rentals). */
function priceOf(p: Product, offer: Filters['offer']): number {
  return Number(
    p.offerType === 'rent' || offer === 'rent' ? p.dailyRentalPrice : p.salePrice,
  );
}

// Page 10 — Advanced Search. Owner: P4 — Saif. Task: SAI-08 in tasks/saif.md.
// Query, result type and sort live in the URL (?q=&type=&sort=), so the Home search can link here.
// Services, venues and catering come from Lujain's services (integration 2026-12-09).
@Component({
  selector: 'app-advanced-search',
  imports: [RouterLink, Reveal, AiCards],
  templateUrl: './advanced-search.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', '../../saif-ai.css', '../products-listing/products-listing.css', './advanced-search.css'],
})
export class AdvancedSearch {
  // AI Visual Product Search (brief feature 15): a photo → similar Eventory products.
  private readonly aiB = inject(AiApiB);
  protected readonly photo = signal('');
  protected photoOffer: '' | 'rent' | 'sale' = '';
  protected readonly photoBusy = signal(false);
  protected readonly photoError = signal('');
  protected readonly photoResult = signal<VisualSearchResult | null>(null);

  protected async pickPhoto(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.photoError.set('');
    this.photoResult.set(null);
    try {
      // Checks the type (PNG, JPG, WebP) and size, and scales the photo down.
      this.photo.set(await imageFileToDataUrl(file, 1200));
      // One step: choosing the photo starts the search.
      await this.searchByPhoto();
    } catch (e) {
      this.photo.set('');
      this.photoError.set(e instanceof AiError ? e.message : 'This photo could not be read. Try another one.');
    }
  }

  protected async searchByPhoto(): Promise<void> {
    if (!this.photo()) {
      this.photoError.set('Choose a photo first.');
      return;
    }
    this.photoBusy.set(true);
    this.photoError.set('');
    try {
      this.photoResult.set(
        await firstValueFrom(this.aiB.visualSearch({ image: this.photo(), offerType: this.photoOffer || undefined })),
      );
    } catch (e) {
      this.photoError.set(e instanceof AiError ? e.message : 'The photo search failed. Try again.');
    } finally {
      this.photoBusy.set(false);
    }
  }

  private readonly productsApi = inject(ProductsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly directory = inject(MarketplaceDirectory);
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);

  protected readonly offerLabel = offerLabel;
  protected readonly categories = signal<Category[]>([]);
  private readonly allCompanies = signal<Company[]>([]);
  protected readonly companies = computed(() => visibleCompanies(this.allCompanies()));
  protected readonly locations = computed(() => locationsOf(this.companies()));
  protected readonly ratings = Array.from({ length: MAX_RATING - 1 }, (_, i) => MAX_RATING - 1 - i);
  protected readonly types: { id: ResultType; label: string }[] = [
    { id: 'products', label: 'Products' },
    { id: 'services', label: 'Services' },
    { id: 'companies', label: 'Companies' },
  ];

  private readonly params = toSignal(this.route.queryParamMap);
  protected readonly query = computed(() => (this.params()?.get('q') ?? '').trim());
  protected readonly type = computed<ResultType>(() => {
    const value = this.params()?.get('type');
    return value === 'services' || value === 'companies' ? value : 'products';
  });
  protected readonly sort = computed(() => (this.params()?.get('sort') ?? '') as Sort);

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  protected readonly filters = signal<Filters>(NO_FILTERS);
  protected readonly filtersOpen = signal(false);
  protected readonly priceError = computed(() => badPriceRange(this.filters()));
  protected readonly limit = signal(PAGE);
  private readonly products = signal<Result[]>([]);

  protected readonly productResults = computed(() => {
    const query = this.query();
    const offer = this.filters().offer;
    const found = applyFilters(
      this.products().filter((p) => matches(query, p.name, p.description ?? '', p.companyName)),
      this.filters(),
    ) as Result[];
    const by: Record<Sort, ((a: Result, b: Result) => number) | null> = {
      '': null,
      priceLow: (a, b) => priceOf(a, offer) - priceOf(b, offer),
      priceHigh: (a, b) => priceOf(b, offer) - priceOf(a, offer),
      rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
      // TBD (team decision): popularity is read as the number of reviews.
      popularity: (a, b) => b.reviewCount - a.reviewCount,
    };
    const compare = by[this.sort()];
    return compare ? [...found].sort(compare) : found;
  });

  protected readonly companyResults = computed(() => {
    const { location } = this.filters();
    return this.companies().filter(
      (c) => matches(this.query(), c.name) && (!location || c.location === location),
    );
  });

  protected readonly catalogState = signal<'idle' | 'loading' | 'error' | 'ready'>('idle');
  private readonly catalog = signal<CatalogResult[]>([]);
  protected readonly catalogResults = computed(() => {
    // The services tab has no filter panel, so only the query and sort apply here.
    const query = this.query();
    const found = this.catalog().filter((item) => matches(query, item.name, item.text, item.location));
    const sort = this.sort();
    if (sort === 'priceLow') return [...found].sort((a, b) => a.price - b.price);
    if (sort === 'priceHigh') return [...found].sort((a, b) => b.price - a.price);
    return found;
  });

  constructor() {
    this.load();
    // The services tab loads its catalog the first time it is shown (also from a shared link).
    effect(() => {
      if (this.type() === 'services' && untracked(this.catalogState) === 'idle') this.loadCatalog();
    });
  }

  protected loadCatalog(): void {
    this.catalogState.set('loading');
    const text = (value: unknown) => (Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : '');
    forkJoin({
      services: this.servicesApi.list(),
      venues: this.venuesApi.list(),
      catering: this.cateringApi.list(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ services, venues, catering }) => {
          this.catalog.set([
            ...services.map((s): CatalogResult => ({
              key: 'service-' + s.id, kind: 'Service', route: ['/services', s.id], name: s.name,
              text: s.description ?? '', location: text(s.location), price: Number(s.price), priceLabel: s.price + ' JOD',
            })),
            ...venues.map((v): CatalogResult => ({
              key: 'venue-' + v.id, kind: 'Venue', route: ['/venues', v.id], name: v.name,
              text: [v.description, text(v.eventTypes), text(v.amenities)].join(' '), location: text(v.location),
              price: Number(v.price), priceLabel: v.price + ' JOD',
            })),
            ...catering.map((c): CatalogResult => ({
              key: 'catering-' + c.id, kind: 'Catering', route: ['/catering', c.id], name: c.name,
              text: text(c.menu), location: '', price: Number(c.pricePerPerson), priceLabel: c.pricePerPerson + ' JOD / guest',
            })),
          ]);
          this.catalogState.set('ready');
        },
        error: () => this.catalogState.set('error'),
      });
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
      // Ratings are extra information: search still works when reviews fail.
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
          this.products.set(products.map((p) => this.toResult(p, reviews, companies, balances.get(p.id))));
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected search(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    this.go({ q: input.value.trim() || null });
  }

  protected go(params: Params): void {
    this.limit.set(PAGE);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
    });
  }

  protected set<K extends keyof Filters>(key: K, value: Filters[K]): void {
    this.limit.set(PAGE);
    this.filters.update((f) => ({ ...f, [key]: value }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected number(event: Event): number | null {
    const value = this.value(event);
    return value === '' ? null : Number(value);
  }

  protected offer(event: Event): Filters['offer'] {
    return this.value(event) as Filters['offer'];
  }

  protected more(): void {
    this.limit.update((n) => n + PAGE);
  }

  protected reset(): void {
    this.filters.set(NO_FILTERS);
    this.limit.set(PAGE);
  }

  private toResult(p: Product, reviews: Review[], companies: readonly Company[], balance?: InventoryBalance): Result {
    const company = companies.find((c) => c.id === p.companyId);
    const own = reviews.filter((r) => r.targetId === p.id);
    return {
      ...p,
      companyName: company?.name ?? 'Unknown company',
      location: company?.location ?? '',
      rating: averageRating(own),
      reviewCount: own.length,
      ...productListingAvailability(p, balance),
    };
  }
}
