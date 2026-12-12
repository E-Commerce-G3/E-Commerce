import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of, type Observable } from 'rxjs';
import type { Catering } from '../../../models/catering';
import type { Order } from '../../../models/order';
import { Product } from '../../../models/product';
import type { Rental } from '../../../models/rental';
import { Review } from '../../../models/review';
import type { Service } from '../../../models/service';
import type { Venue } from '../../../models/venue';
import { CateringApi } from '../../../services/catering-api';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { ReviewsApi } from '../../../services/reviews-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import {
  MAX_RATING,
  offerLabel,
  PRODUCT_TARGET_TYPE,
} from '../../company/company-manage-products/product-options';
import { MarketplaceDirectory, categoriesOfType, visibleCompanies } from '../../marketplace/marketplace-directory';
import { categoryIcon } from '../../marketplace/products-listing/products-listing';
import { MoneyPipe } from '../../../shared/i18n/locale';
import { PromoBanner } from '../../../shared/ads/promo-banner';
import { QuickAdd } from '../../../shared/quick-add';
import { CountUp, Reveal } from './home-motion';
import { EXAMPLE_REVIEWS, ReviewMarquee, type MarqueeReview } from './review-marquee';
import { EventoryStudio } from './studio';
import { CompanyPreview } from './company-preview';
import { RfqCard } from './rfq-card';
import { SectionRidge } from './section-ridge';
import {
  IconName,
  UiEmptyState,
  UiIcon,
  UiListingCard,
  UiPhoto,
  UiSection,
  UiSkeletonGrid,
} from '../../../shared/ui';

const HOT = 3;
const BEST_SELLERS = 8;
const RENTALS = 8;
const NEW_ARRIVALS = 8;
const SERVICES = 4;
const COMPANIES = 3;
const REVIEWS = 3;
const SOLD = ['confirmed', 'shipped', 'delivered', 'completed'];
const RENTED = ['approved', 'delivered', 'returned', 'returnedEarly'];

/** Test data holds reviews like "wwww": keep text that reads like a sentence. */
function looksReal(text: string): boolean {
  const t = text.trim();
  return t.length >= 12 && /\s/.test(t) && /[aeiou]/i.test(t);
}

/** One product per category in turn (keeping each category's order), so a grid shows variety. */
function acrossCategories(products: Product[]): Product[] {
  const groups = new Map<string, Product[]>();
  for (const p of products) groups.set(String(p.categoryId), [...(groups.get(String(p.categoryId)) ?? []), p]);
  const queues = [...groups.values()];
  const out: Product[] = [];
  for (let i = 0; out.length < products.length; i++) for (const q of queues) if (q[i]) out.push(q[i]);
  return out;
}

/** A product's headline price: the sale price, or a week of rental. */
function listPrice(p: Product): number {
  return Number(p.salePrice) || (Number(p.weeklyRentalPrice) || Number(p.dailyRentalPrice) * 7) || 0;
}

/** Extra sources: the page still shows products when one of them fails. */
const orEmpty = <T>(source: Observable<T[]>) => source.pipe(catchError(() => of<T[]>([])));

// Page 01 — Home Page. Owner: P4 — Saif. Task: SAI-09 in tasks/saif.md.
// The navigation bar and footer belong to the app shell (who builds them is a team decision).
// Rework 2026-12-10 (Ghaith asked for many more sections and a best-seller overview). Every section reads
// real data: best sellers by units sold in confirmed orders, popular rentals by approved rentals, new
// arrivals, categories with counts, marketplace numbers, services, venues and catering, companies with
// their listing counts, reviews and a closing call to action.
@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    EventoryStudio,
    CompanyPreview,
    MoneyPipe,
    PromoBanner,
    QuickAdd,
    Reveal,
    CountUp,
    ReviewMarquee,
    RfqCard,
    SectionRidge,
    UiEmptyState,
    UiIcon,
    UiListingCard,
    UiPhoto,
    UiSection,
    UiSkeletonGrid,
  ],
  templateUrl: './home.html',
  styleUrls: ['./home-hero.css', './home.css', './home-sections.css', './home-hot.css', './home-motion.css'],
})
export class Home {
  /** `/` opens the Studio entrance over this page; `/home` (data.entrance false) shows the page alone. */
  protected readonly entrance = inject(ActivatedRoute).snapshot.data['entrance'] !== false;
  private readonly productsApi = inject(ProductsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(MarketplaceDirectory);

  protected readonly offerLabel = offerLabel;
  protected readonly maxRating = MAX_RATING;
  /** Home features strip (public theme): each claim matches how the platform works today. */
  protected readonly features: { title: string; text: string; icon: IconName }[] = [
    { title: 'Delivered to you', text: "Each seller's delivery partner brings your order. Delivery is added at checkout.", icon: 'truck' },
    { title: 'Rent or buy', text: 'Own it, or rent it for exactly your event days.', icon: 'calendar' },
    { title: 'Stock checked', text: 'Availability is checked again before you pay.', icon: 'check' },
    { title: 'Request quotes', text: 'Compare offers from several companies in one place.', icon: 'message' },
  ];
  protected readonly quickSearches = ['Chairs', 'Speakers', 'Tents', 'Lighting', 'Tables', 'Stages'];
  protected readonly steps: { title: string; text: string; icon: IconName }[] = [
    { title: 'Find what you need', text: 'Search equipment, services, venues and catering from companies across Jordan.', icon: 'search' },
    { title: 'Buy, rent or book', text: 'Buy to keep, rent for your event days, or send a booking request to a provider.', icon: 'calendar' },
    { title: 'Pay securely', text: 'Pay by card through Stripe or cash on delivery. Stock is checked again first.', icon: 'shield' },
    { title: 'Delivered and set up', text: "The seller's delivery partner brings it, and collects rentals after your event.", icon: 'truck' },
  ];

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  /** Collection tabs (Olipop-style chips): one product row instead of three grids in a row. */
  protected readonly tab = signal<'best' | 'rent' | 'new'>('best');
  private readonly products = signal<Product[]>([]);
  private readonly reviews = signal<Review[]>([]);
  private readonly orders = signal<Order[]>([]);
  private readonly rentals = signal<Rental[]>([]);
  private readonly services = signal<Service[]>([]);
  private readonly venues = signal<Venue[]>([]);
  private readonly catering = signal<Catering[]>([]);
  private readonly allCompanies = toSignal(this.directory.companies$, { initialValue: [] });
  private readonly allCategories = toSignal(this.directory.categories$, { initialValue: [] });

  /** Units sold per product in confirmed, shipped, delivered and completed orders. */
  private readonly unitsSold = computed(() => {
    const units = new Map<string, number>();
    for (const order of this.orders()) {
      if (!SOLD.includes(order.status)) continue;
      for (const item of order.items ?? []) units.set(String(item.productId), (units.get(String(item.productId)) ?? 0) + (Number(item.quantity) || 0));
    }
    return units;
  });

  /** Times each product was rented (approved, delivered and returned rentals). */
  private readonly timesRented = computed(() => {
    const times = new Map<string, number>();
    for (const r of this.rentals()) if (RENTED.includes(r.status)) times.set(String(r.productId), (times.get(String(r.productId)) ?? 0) + 1);
    return times;
  });

  /** Demand per product from real signals: units sold, times rented and reviews. */
  private readonly demand = computed(() => {
    const reviews = new Map<string, number>();
    for (const r of this.reviews()) reviews.set(String(r.targetId), (reviews.get(String(r.targetId)) ?? 0) + 1);
    const score = new Map<string, number>();
    for (const p of this.products()) {
      score.set(p.id, (this.unitsSold().get(p.id) ?? 0) + (this.timesRented().get(p.id) ?? 0) + 0.5 * (reviews.get(p.id) ?? 0));
    }
    return score;
  });

  /**
   * Hot right now: the three most wanted products, each from a different category. Before anything has
   * sold or been rented, the standout (highest priced) item of three categories, shown without figures.
   */
  protected readonly hot = computed(() => {
    const demand = this.demand();
    const withPhoto = this.products().filter((p) => p.images?.length);
    const wanted = withPhoto.filter((p) => (demand.get(p.id) ?? 0) > 0).sort((a, b) => (demand.get(b.id) ?? 0) - (demand.get(a.id) ?? 0));
    const standout = acrossCategories([...withPhoto].sort((a, b) => listPrice(b) - listPrice(a)));
    const picks: Product[] = [];
    const categories = new Set<string>();
    for (const p of [...wanted, ...standout]) {
      if (picks.length === HOT || picks.includes(p) || categories.has(String(p.categoryId))) continue;
      categories.add(String(p.categoryId));
      picks.push(p);
    }
    const companies = new Map(this.allCompanies().map((c) => [String(c.id), c.name]));
    const categoryNames = new Map(this.allCategories().map((c) => [String(c.id), c.name]));
    return picks.map((product, i) => ({
      product,
      rank: i + 1,
      sold: this.unitsSold().get(product.id) ?? 0,
      rented: this.timesRented().get(product.id) ?? 0,
      company: companies.get(String(product.companyId)) ?? '',
      category: categoryNames.get(String(product.categoryId)) ?? '',
    }));
  });
  protected readonly hotIsDemand = computed(() => this.hot().some((h) => (this.demand().get(h.product.id) ?? 0) > 0));

  /** Best sellers by units sold, then a mix across categories; never repeats the hot three. */
  protected readonly bestSellers = computed(() => {
    const units = this.unitsSold();
    const shown = new Set(this.hot().map((h) => h.product.id));
    const left = this.products().filter((p) => !shown.has(p.id));
    const sold = left.filter((p) => (units.get(p.id) ?? 0) > 0).sort((a, b) => (units.get(b.id) ?? 0) - (units.get(a.id) ?? 0));
    const rest = acrossCategories(left.filter((p) => !units.get(p.id) && p.images?.length));
    return [...sold, ...rest].slice(0, BEST_SELLERS).map((product, i) => ({
      product,
      sold: units.get(product.id) ?? 0,
      rank: i + 1,
    }));
  });
  protected readonly hasSales = computed(() => this.bestSellers().some((b) => b.sold > 0));

  /** Rentable products not shown above, most rented first. */
  protected readonly popularRentals = computed(() => {
    const times = this.timesRented();
    const shown = new Set([...this.hot().map((h) => h.product.id), ...this.bestSellers().map((b) => b.product.id)]);
    return this.products()
      .filter((p) => (p.offerType === 'rent' || p.offerType === 'both') && !shown.has(p.id))
      .sort((a, b) => (times.get(b.id) ?? 0) - (times.get(a.id) ?? 0))
      .slice(0, RENTALS)
      .map((product) => ({ product, rented: times.get(product.id) ?? 0 }));
  });

  /** Newest products not already shown above (MockAPI ids count up). */
  protected readonly newArrivals = computed(() => {
    const shown = new Set([
      ...this.hot().map((h) => h.product.id),
      ...this.bestSellers().map((b) => b.product.id),
      ...this.popularRentals().map((r) => r.product.id),
    ]);
    return this.products().filter((p) => !shown.has(p.id)).slice(0, NEW_ARRIVALS);
  });

  /** Equipment categories with how many products each has, fullest first. */
  protected readonly categories = computed(() => {
    const counts = new Map<string, number>();
    for (const p of this.products()) counts.set(String(p.categoryId), (counts.get(String(p.categoryId)) ?? 0) + 1);
    return categoriesOfType(this.allCategories(), 'product')
      .filter((c) => c.name?.trim())
      .map((c) => ({ id: String(c.id), name: c.name, icon: categoryIcon(c.name), count: counts.get(String(c.id)) ?? 0 }))
      .sort((a, b) => b.count - a.count);
  });

  /** Services with a photo first, for the services strip. */
  protected readonly topServices = computed(() =>
    [...this.services()].sort((a, b) => (b.images?.length ? 1 : 0) - (a.images?.length ? 1 : 0)).slice(0, SERVICES),
  );

  protected readonly explore = computed(() => [
    { title: 'Venues', text: 'Halls and outdoor spaces for your event.', link: '/venues', image: '/images/venue.jpg', count: this.venues().length, noun: 'venues' },
    { title: 'Services', text: 'Planning, photography, sound, decoration and more.', link: '/services', image: '/images/service.jpg', count: this.services().length, noun: 'services' },
    { title: 'Food and catering', text: 'Menus and catering teams for any group size.', link: '/catering', image: '/images/catering.jpg', count: this.catering().length, noun: 'offers' },
  ]);

  protected readonly studioProducts = computed(() =>
    [...this.hot(), ...this.bestSellers()].slice(0, BEST_SELLERS).map(item => item.product),
  );

  /** Feature active companies with portfolio covers first, then rank by listing count. */
  protected readonly companies = computed(() => {
    const listings = [...this.products(), ...this.services(), ...this.venues(), ...this.catering()];
    const byCompany = new Map<string, typeof listings>();
    for (const item of listings) {
      const id = String(item.companyId);
      if (!byCompany.has(id)) byCompany.set(id, []);
      byCompany.get(id)!.push(item);
    }
    return visibleCompanies(this.allCompanies())
      .map(company => {
        const items = byCompany.get(String(company.id)) ?? [];
        const photos = [company.coverImage, ...items.map(item => item.images?.[0]), ...company.gallery].filter(Boolean);
        return { company, count: items.length, photos: [...new Set(photos)].slice(0, 3) };
      })
      .filter(entry => entry.count > 0)
      .sort((a, b) => Number(!!b.company.coverImage) - Number(!!a.company.coverImage) || b.count - a.count)
      .slice(0, COMPANIES);
  });

  /** Marketplace numbers, all counted from the live data; a zero figure is left out. */
  protected readonly numbers = computed(() =>
    [
      { label: 'Companies', value: visibleCompanies(this.allCompanies()).length, icon: 'building' as IconName },
      { label: 'Products to buy or rent', value: this.products().length, icon: 'box' as IconName },
      { label: 'Services, venues and catering', value: this.services().length + this.venues().length + this.catering().length, icon: 'party' as IconName },
      { label: 'Orders and rentals placed', value: this.orders().length + this.rentals().length, icon: 'cart' as IconName },
    ].filter((n) => n.value > 0),
  );

  /** Latest product reviews, one per product and text (test data repeats the same review). */
  protected readonly latestReviews = computed(() => {
    const seen = new Set<string>();
    return [...this.reviews()]
      .reverse()
      .map((r) => ({ ...r, product: this.products().find((p) => p.id === r.targetId) }))
      .filter((r) => {
        const key = `${r.targetId}|${r.review.trim().toLowerCase()}`;
        if (!r.product || !looksReal(r.review) || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, REVIEWS);
  });

  /** Tabs that have products, in order. */
  protected readonly tabs = computed(() =>
    [
      { id: 'best' as const, label: this.hasSales() ? 'Best sellers' : 'Featured', count: this.bestSellers().length },
      { id: 'rent' as const, label: 'Popular rentals', count: this.popularRentals().length },
      { id: 'new' as const, label: 'New arrivals', count: this.newArrivals().length },
    ].filter((t) => t.count > 0),
  );

  /**
   * The review strip: real reviews first. While there are fewer than REVIEWS usable ones, clearly labelled example
   * reviews (EXAMPLE_REVIEWS, demo copy) fill it, each attached to a real product picked from the loaded catalog.
   * Examples are display-only: never saved, never counted in any rating.
   */
  protected readonly marquee = computed<MarqueeReview[]>(() => {
    const real: MarqueeReview[] = this.latestReviews().map((r) => ({
      key: 'r' + r.id, text: r.review.trim(), rating: Math.max(0, Math.min(MAX_RATING, Math.round(Number(r.rating) || 0))), author: 'Customer',
      productId: r.targetId, productName: r.product!.name, example: false,
    }));
    if (real.length >= REVIEWS) return real;
    const pool = acrossCategories(this.products().filter((p) => p.images?.length));
    if (!pool.length) return real;
    const examples = EXAMPLE_REVIEWS.map((e, i) => {
      const p = pool[i % pool.length];
      return { key: 'e' + i, text: e.text, rating: e.rating, author: e.author, productId: p.id, productName: p.name, example: true };
    });
    return [...real, ...examples];
  });

  /** Arrow keys, Home and End move between the collection tabs (WAI-ARIA tabs pattern). */
  protected onTabKey(event: KeyboardEvent): void {
    const ids = this.tabs().map((t) => t.id);
    const i = ids.indexOf(this.tab());
    const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key as 'ArrowRight' | 'ArrowLeft'];
    const next = step ? (i + step + ids.length) % ids.length : event.key === 'Home' ? 0 : event.key === 'End' ? ids.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    this.tab.set(ids[next]);
    (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=tab]')[next]?.focus();
  }

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      products: this.productsApi.listForCustomers(),
      reviews: orEmpty(this.reviewsApi.list({ targetType: PRODUCT_TARGET_TYPE })),
      orders: orEmpty(this.ordersApi.list()),
      rentals: orEmpty(this.rentalsApi.list()),
      services: orEmpty(this.servicesApi.list()),
      venues: orEmpty(this.venuesApi.list()),
      catering: orEmpty(this.cateringApi.list()),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          // Newest first: MockAPI ids count up, so a product added last shows at the top.
          this.products.set([...data.products].sort((a, b) => Number(b.id) - Number(a.id)));
          this.reviews.set(data.reviews);
          this.orders.set(data.orders);
          this.rentals.set(data.rentals);
          this.services.set(data.services);
          this.venues.set(data.venues);
          this.catering.set(data.catering);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  /** Card price: rental per day, or the sale price. */
  protected priceOf(p: Product): number {
    return p.offerType === 'rent' ? p.dailyRentalPrice : p.salePrice;
  }

  protected conditionOf(p: Product): string {
    return p.condition ? p.condition.charAt(0).toUpperCase() + p.condition.slice(1) : 'Event equipment';
  }

  protected serviceLocation(s: Service): string {
    return Array.isArray(s.location) ? s.location.join(', ') : s.location;
  }

  /** Filled and empty stars for a review rating (visual only; screen readers get the number). */
  protected stars(rating: number): string {
    const filled = Math.max(0, Math.min(MAX_RATING, Math.round(rating)));
    return '★'.repeat(filled) + '☆'.repeat(MAX_RATING - filled);
  }
}
