import { HttpErrorResponse } from '@angular/common/http';
import { MoneyPipe } from '../../../shared/i18n/locale';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, firstValueFrom, from, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../../services/auth';
import { ReviewsApi } from '../../../services/reviews-api';
import { WishlistsApi } from '../../../services/wishlists-api';
import type { Review } from '../../../models/review';
import { CompaniesApi } from '../../../services/companies-api';
import { Service } from '../../../models/service';
import { Venue } from '../../../models/venue';
import { Catering } from '../../../models/catering';
import { Package } from '../../../models/package';
import { CatalogResource, demoCompanyId } from '../../../services/catalog-resource';
import { CateringApi } from '../../../services/catering-api';
import { PackagesApi } from '../../../services/packages-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import { MarketplaceDirectory, categoriesOfType } from '../../marketplace/marketplace-directory';
import {
  Highlight,
  IconName,
  RailItem,
  UiCategoryRail,
  UiEmptyState,
  UiHighlights,
  UiIcon,
  UiListingCard,
  UiPhotoMosaic,
  UiRatingSummary,
  UiReserveCard,
  UiSheet,
  UiSkeletonGrid,
  UiStickyBar,
  UiLoadMore,
  growingList,
} from '../../../shared/ui';
import { BookingsApi, bookingListingKey, holdsSlot } from '../../../services/bookings-api';
import { ProductReviews } from '../../marketplace/product-details/product-reviews';

export type CatalogKind = 'services' | 'venues' | 'catering';
type Item = Service | Venue | Catering;
type Result = { state: 'loading' | 'ready' | 'error' | 'missing'; items: Item[] };

const reviewTarget = { services: 'service', venues: 'venue', catering: 'catering' } as const;

const headings = {
  services: {
    title: 'Event services',
    summary: 'Find planners, photographers, and production teams for your event.',
  },
  venues: {
    title: 'Event venues',
    summary: 'Find a space that fits your guest list and the way you want to host.',
  },
  catering: {
    title: 'Food & catering',
    summary: 'Browse menus, coffee breaks, and catering for groups.',
  },
};

@Component({
  selector: 'app-provider-catalog',
  imports: [
    RouterLink,
    MoneyPipe,
    UiCategoryRail,
    UiEmptyState,
    UiHighlights,
    UiIcon,
    UiListingCard,
    UiPhotoMosaic,
    UiRatingSummary,
    UiReserveCard,
    UiSheet,
    UiSkeletonGrid,
    UiStickyBar,
    UiLoadMore,
    ProductReviews,
  ],
  templateUrl: './catalog.html',
  styleUrls: ['./catalog.css', './catalog-detail.css'],
})
export class ProviderCatalog {
  readonly kind = input.required<CatalogKind>();
  readonly detail = input(false);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly wishlistsApi = inject(WishlistsApi);
  private readonly refreshWishlist = signal(0);
  protected readonly wishlistBusy = signal(false);
  protected readonly wishlistNotice = signal<{ key: string; message: string } | null>(null);
  private readonly route = inject(ActivatedRoute);
  private readonly services = inject(ServicesApi);
  private readonly venues = inject(VenuesApi);
  private readonly catering = inject(CateringApi);
  private readonly packagesApi = inject(PackagesApi);
  private readonly bookings = inject(BookingsApi);
  private readonly reload = signal(0);
  protected readonly query = signal('');
  protected readonly location = signal('');
  protected readonly category = signal('');
  protected readonly amenity = signal('');
  protected readonly date = signal('');
  protected readonly budget = signal('');
  protected readonly guests = signal('');
  protected readonly activePhoto = signal('');
  protected readonly filtersOpen = signal(false);
  /** Filters set inside the filter sheet (search and category have their own controls). */
  protected readonly activeCount = computed(
    () => [this.location(), this.amenity(), this.date(), this.budget(), this.guests()].filter((v) => v.trim()).length,
  );
  protected readonly heading = computed(() => headings[this.kind()]);
  protected readonly api = computed<Pick<CatalogResource<Item>, 'get' | 'list' | 'isDemo'>>(
    () =>
      ({
        services: this.services,
        venues: this.venues,
        catering: this.catering,
      })[this.kind()],
  );
  protected readonly result = toSignal(
    combineLatest([
      toObservable(this.api),
      this.route.paramMap,
      toObservable(this.reload),
      toObservable(this.detail),
    ]).pipe(
      switchMap(([api, params, , detail]) => {
        const id = params.get('id');
        const source =
          detail && id ? api.get(id).pipe(map((item) => (item ? [item] : []))) : api.list();
        return source.pipe(
          map((items): Result => ({ state: detail && !items.length ? 'missing' : 'ready', items })),
          startWith<Result>({ state: 'loading', items: [] }),
          catchError((error: unknown) =>
            of<Result>({
              state:
                error instanceof HttpErrorResponse && error.status === 404 && detail
                  ? 'missing'
                  : 'error',
              items: [],
            }),
          ),
        );
      }),
    ),
    { initialValue: { state: 'loading', items: [] } as Result },
  );
  protected readonly item = computed(() => this.result().items[0]);
  protected readonly signedInUid = this.auth.currentUid;
  private readonly wishlistTarget = computed(() => {
    const customerId = this.signedInUid();
    const itemId = this.item()?.id;
    if (!this.detail() || !customerId || !itemId || this.api().isDemo) return null;
    return { customerId, itemId, itemType: reviewTarget[this.kind()] };
  });
  protected readonly wishlistKey = computed(() => this.targetKey(this.wishlistTarget()));
  protected readonly saved = toSignal(
    combineLatest([toObservable(this.wishlistTarget), toObservable(this.refreshWishlist)]).pipe(
      switchMap(([target]) => {
        const key = this.targetKey(target);
        if (!target) return of({ key, item: null, status: 'ready' as const });
        return this.wishlistsApi.find(target.customerId, target.itemId, target.itemType).pipe(
          map((item) => ({ key, item, status: 'ready' as const })),
          startWith({ key, item: null, status: 'loading' as const }),
          catchError(() => of({ key, item: null, status: 'error' as const })),
        );
      }),
    ),
    {
      initialValue: { key: '', item: null, status: 'ready' as const },
    },
  );

  private targetKey(
    target: { customerId: string; itemType: string; itemId: string } | null,
  ): string {
    return target ? JSON.stringify([target.customerId, target.itemType, target.itemId]) : '';
  }

  protected retryWishlist(): void {
    this.refreshWishlist.update((value) => value + 1);
  }

  protected async toggleWishlist(): Promise<void> {
    const target = this.wishlistTarget();
    const key = this.wishlistKey();
    const saved = this.saved();
    if (!target || saved.key !== key || saved.status !== 'ready' || this.wishlistBusy()) return;

    this.wishlistBusy.set(true);
    this.wishlistNotice.set(null);
    try {
      const access = await this.auth.sessionAccess();
      if (this.wishlistKey() !== key) return;
      if (
        !access ||
        access.user.uid !== target.customerId ||
        access.account?.accountType !== 'customer' ||
        access.account.status !== 'active'
      ) {
        this.wishlistNotice.set({ key, message: 'A signed-in customer account is required.' });
        return;
      }
      if (saved.item) {
        await firstValueFrom(this.wishlistsApi.remove(saved.item.id));
      } else {
        await firstValueFrom(this.wishlistsApi.add(target));
      }
      this.retryWishlist();
    } catch {
      this.wishlistNotice.set({ key, message: 'Could not update your wishlist. Try again.' });
    } finally {
      this.wishlistBusy.set(false);
    }
  }

  protected readonly wishlistReturnUrl = () => this.router.url;

  protected readonly reservations = toSignal(
    toObservable(this.result).pipe(
      switchMap((result) => result.items.length
        ? from(this.bookings.list()).pipe(
            map((records) => {
              // Approved and completed bookings per listing: their dates are shown as booked (other dates stay open).
              const booked = new Map<string, string[]>();
              for (const record of records.filter(holdsSlot)) {
                const key = bookingListingKey(record);
                booked.set(key, [...(booked.get(key) ?? []), record.date]);
              }
              return booked;
            }),
            startWith(null),
            catchError(() => of(null)),
          )
        : of(null)),
    ),
    { initialValue: null },
  );

  protected reviewTargetType(): string {
    return reviewTarget[this.kind()];
  }

  protected bookedDates(item: Item): string[] {
    const key = bookingListingKey({
      providerId: item.companyId, bookingType: reviewTarget[this.kind()], itemId: item.id,
    });
    return [...new Set(this.reservations()?.get(key) ?? [])].sort();
  }
  protected readonly packages = toSignal(
    toObservable(this.item).pipe(
      switchMap((item) =>
        this.detail() &&
        item &&
        !('capacity' in item) &&
        this.api().isDemo === this.packagesApi.isDemo
          ? this.packagesApi.list({ companyId: item.companyId }).pipe(
              startWith([] as Package[]),
              catchError(() => of(null)),
            )
          : of([] as Package[]),
      ),
    ),
    { initialValue: [] as Package[] },
  );
  protected readonly categories = computed(() =>
    [
      ...new Set(
        this.result().items.flatMap((item) =>
          'categoryId' in item
            ? [item.categoryId]
            : 'capacity' in item
              ? (item.eventTypes ?? [])
              : [],
        ),
      ),
    ]
      .filter(Boolean)
      .sort(),
  );
  // Provider names from Amani's CompaniesApi (the only source of companies), visible listings only.
  private readonly companies = toSignal(
    inject(CompaniesApi)
      .getCompanies()
      .pipe(
        map(
          (items) =>
            new Map(
              items
                .filter((item) => item.status === 'visible' && item.name.trim())
                .map((item) => [item.id, item.name]),
            ),
        ),
        catchError(() => of(new Map<string, string>())),
      ),
    { initialValue: new Map<string, string>() },
  );

  protected providerName(companyId: string): string | undefined {
    return companyId === demoCompanyId ? 'Demo provider' : this.companies().get(String(companyId));
  }

  // Ruaa's categories through the shared directory, so admin changes reach this page on refresh.
  private readonly serviceCategories = toSignal(
    inject(MarketplaceDirectory).categories$.pipe(
      map(
        (items) =>
          new Map(
            categoriesOfType(items, 'service')
              .filter((item) => item.name?.trim())
              .map((item) => [String(item.id), item.name]),
          ),
      ),
    ),
    { initialValue: new Map<string, string>() },
  );
  protected readonly reviewState = toSignal(
    toObservable(this.kind).pipe(
      switchMap((kind) =>
        this.reviewsApi.list({ targetType: reviewTarget[kind] }).pipe(
          map((records) => ({
            status: 'ready' as const,
            records: records.filter((record) => {
              const rating = Number(record.rating);
              return Number.isFinite(rating) && rating >= 1 && rating <= 5;
            }),
          })),
          startWith({ status: 'loading' as const, records: [] }),
          catchError(() => of({ status: 'error' as const, records: [] })),
        ),
      ),
    ),
    { initialValue: { status: 'loading', records: [] } },
  );
  private readonly reviewsByItem = computed(() => {
    const groups = new Map<string, Review[]>();
    for (const review of this.reviewState().records) {
      const id = String(review.targetId);
      const entries = groups.get(id) ?? [];
      entries.push(review);
      groups.set(id, entries);
    }
    return groups;
  });

  protected reviewsFor(id: string): Review[] {
    return this.reviewsByItem().get(String(id)) ?? [];
  }

  protected ratingFor(id: string): string | undefined {
    const reviews = this.reviewsFor(id);
    if (!reviews.length) return undefined;
    return (
      reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length
    ).toFixed(1);
  }

  protected categoryLabel(id: string): string {
    if (this.kind() !== 'services') return id;
    // A missing or legacy reference is shown as uncategorized, never as a raw ID.
    return this.serviceCategories().get(String(id)) ?? 'Uncategorized';
  }

  protected readonly invalidNumbers = computed(() => {
    const budget = Number(this.budget());
    const guests = Number(this.guests());
    return (
      !Number.isFinite(budget) ||
      budget < 0 ||
      (!!this.guests() && (!Number.isSafeInteger(guests) || guests < 1))
    );
  });
  protected readonly filtered = computed(() =>
    this.invalidNumbers()
      ? []
      : this.result().items.filter((item) => {
          const location = this.locationText(item);
          const query = this.query().trim().toLowerCase();
          const guests = Number(this.guests());
          return (
            [
              item.name,
              this.description(item),
              location,
              ...this.menu(item),
              'categoryId' in item ? this.categoryLabel(item.categoryId) : '',
            ]
              .join(' ')
              .toLowerCase()
              .includes(query) &&
            location.toLowerCase().includes(this.location().trim().toLowerCase()) &&
            (!this.category() ||
              ('categoryId' in item
                ? item.categoryId === this.category()
                : 'capacity' in item && item.eventTypes?.includes(this.category()))) &&
            (!this.amenity().trim() ||
              ('capacity' in item &&
                (item.amenities ?? [])
                  .join(' ')
                  .toLowerCase()
                  .includes(this.amenity().trim().toLowerCase()))) &&
            (!this.date() || item.availableDates?.includes(this.date())) &&
            (!this.budget() || this.price(item) <= Number(this.budget())) &&
            (!this.guests() ||
              ('capacity' in item && item.capacity >= guests) ||
              ('minimumOrder' in item && item.minimumOrder <= guests))
          );
        }),
  );
  /** First 12 listings, then 12 more per "Show more" (resets when the search or filters change). */
  protected readonly shownEntries = growingList(this.filtered, 12);
  protected readonly nounFor = { services: 'services', venues: 'venues', catering: 'catering offers' } as const;

  // ── Redesign v2 view helpers (display only; no data is read or written here) ──

  /** Category rail: "All" plus each category, without placeholder labels. */
  protected readonly railItems = computed<RailItem[]>(() => [
    { key: 'all', label: 'All', icon: this.kind() === 'venues' ? 'venues' : this.kind() === 'catering' ? 'catering' : 'services' },
    ...this.categories()
      .map((value) => ({ key: value, label: this.categoryLabel(value), icon: railIcon(this.categoryLabel(value)) }))
      .filter((item) => item.label !== 'Uncategorized' && item.label.length <= 32),
  ]);

  protected cardMeta(item: Item): string {
    if ('minimumOrder' in item) return `Minimum ${item.minimumOrder} guests`;
    return this.providerName(item.companyId) ? this.locationText(item) : '';
  }

  protected hostLine(item: Item): string {
    const parts = [this.locationText(item)];
    if ('categoryId' in item) parts.push(this.categoryLabel(item.categoryId));
    if ('eventTypes' in item && item.eventTypes?.length) parts.push(item.eventTypes.slice(0, 3).join(', '));
    return parts.filter((p) => p && p !== 'Uncategorized').join(' · ') || 'Eventory partner';
  }

  protected highlights(item: Item): Highlight[] {
    const list: Highlight[] = [];
    if ('capacity' in item) list.push({ icon: 'users', title: `Up to ${item.capacity} guests`, text: 'Maximum capacity set by the venue.' });
    if ('minimumOrder' in item) list.push({ icon: 'users', title: `Minimum ${item.minimumOrder} guests`, text: 'The smallest order this caterer takes.' });
    const dates = item.availableDates?.length ?? 0;
    list.push(
      dates
        ? { icon: 'calendar', title: `${dates} available ${dates === 1 ? 'date' : 'dates'}`, text: 'Listed by the provider.' }
        : { icon: 'calendar', title: 'Request your date', text: 'No dates listed; the provider confirms your request.' },
    );
    if (this.locationText(item)) list.push({ icon: 'location', title: this.locationText(item) });
    return list;
  }

  /** Review counts for 5, 4, 3, 2 and 1 stars, from the reviews already loaded. */
  protected barsFor(id: string): number[] {
    const reviews = this.reviewsFor(id);
    return [5, 4, 3, 2, 1].map((stars) => reviews.filter((r) => Math.round(Number(r.rating)) === stars).length);
  }

  protected retry(): void {
    this.reload.update((count) => count + 1);
  }

  protected reset(): void {
    this.query.set('');
    this.location.set('');
    this.category.set('');
    this.amenity.set('');
    this.date.set('');
    this.budget.set('');
    this.guests.set('');
  }

  protected locationText(item: Item): string {
    if (!('location' in item) || !item.location) return '';
    if (typeof item.location === 'string') return item.location;
    return Object.values(item.location)
      .filter((value) => typeof value === 'string')
      .join(', ');
  }

  protected price(item: Item): number {
    return 'price' in item ? item.price : item.pricePerPerson;
  }
  protected description(item: Item): string {
    return 'description' in item ? (item.description ?? '') : '';
  }

  protected labels(values: unknown[]): string[] {
    return values.flatMap((value) => {
      if (typeof value === 'string') return [value];
      if (!value || typeof value !== 'object') return [];
      const entry = value as Record<string, unknown>;
      const label = entry['name'] ?? entry['title'] ?? entry['label'];
      return typeof label === 'string' ? [label] : [];
    });
  }

  protected menu(item: Item): string[] {
    if (!('menu' in item) || !item.menu) return [];
    return this.labels(Array.isArray(item.menu) ? item.menu : Object.values(item.menu).flat());
  }
}

/** Picks a line icon for a service category or event type from its name (display only). */
function railIcon(label: string): IconName {
  const n = label.toLowerCase();
  if (/photo|video|camera/.test(n)) return 'camera';
  if (/music|dj|band|sound|entertain/.test(n)) return 'music';
  if (/wedding|bride/.test(n)) return 'ring';
  if (/conference|meeting|corporate|seminar/.test(n)) return 'mic';
  if (/birthday|party|celebration/.test(n)) return 'cake';
  if (/graduat/.test(n)) return 'cap';
  if (/decor|flower|styling/.test(n)) return 'flower';
  if (/plan|coordinat/.test(n)) return 'calendar';
  if (/deliver|transport/.test(n)) return 'truck';
  if (/food|cater|chef|cake/.test(n)) return 'catering';
  if (/reception|gala|dinner/.test(n)) return 'party';
  if (/light|stage|production/.test(n)) return 'light';
  return 'sparkles';
}
