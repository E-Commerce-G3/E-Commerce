import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Product } from '../../../models/product';
import { Review } from '../../../models/review';
import { ProductsApi } from '../../../services/products-api';
import { ReviewsApi } from '../../../services/reviews-api';
import {
  MAX_RATING,
  offerLabel,
  PRODUCT_TARGET_TYPE,
} from '../../company/company-manage-products/product-options';
import { MarketplaceDirectory, visibleCompanies } from '../../marketplace/marketplace-directory';
import { MoneyPipe } from '../../../shared/i18n/locale';
import {
  IconName,
  RailItem,
  UiCategoryRail,
  UiEmptyState,
  UiIcon,
  UiListingCard,
  UiPhoto,
  UiScroller,
  UiSection,
  UiSkeletonGrid,
} from '../../../shared/ui';

const ROW = 10; // listing cards per curated row (horizontal scroller)
const COMPANIES = 4;
const REVIEWS = 3;

// Page 01 — Home Page. Owner: P4 — Saif. Task: SAI-09 in tasks/saif.md.
// The navigation bar and footer belong to the app shell (who builds them is a team decision).
// Categories come from Ruaa's CategoryService and featured companies from Amani's CompaniesApi
// (visible listings only). The AI section is deferred.
@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    MoneyPipe,
    UiCategoryRail,
    UiEmptyState,
    UiIcon,
    UiListingCard,
    UiPhoto,
    UiScroller,
    UiSection,
    UiSkeletonGrid,
  ],
  templateUrl: './home.html',
  styleUrls: ['./home.css', './home-sections.css'],
})
export class Home {
  private readonly productsApi = inject(ProductsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(MarketplaceDirectory);

  protected readonly offerLabel = offerLabel;
  private readonly allCategories = toSignal(this.directory.categories$, { initialValue: [] });
  // Only equipment categories belong here; service categories share the same API.
  // A category without its own image gets one of the local equipment photos.
  protected readonly categories = computed(() =>
    this.allCategories()
      .filter((c) => c.type !== 'service')
      .map((c, i) => ({
      ...c,
      image: c.image || `/images/${['chair', 'speaker', 'balloons'][i % 3]}.jpg`,
    })),
  );
  /** Category rail (view only): every category opens the equipment listing, as before. */
  protected readonly railItems = computed<RailItem[]>(() =>
    this.categories().map((c) => ({ key: c.id, label: c.name, icon: categoryIcon(c.name), link: '/products' })),
  );
  protected readonly steps: { title: string; text: string; icon: IconName }[] = [
    { title: 'Search and compare', text: 'Find equipment and compare prices side by side.', icon: 'search' },
    { title: 'Buy or rent', text: 'Choose to own it, or rent it for your event days.', icon: 'cart' },
    { title: 'Run your event', text: 'Add venues, services and catering to the same plan.', icon: 'calendar' },
  ];
  private readonly allCompanies = toSignal(this.directory.companies$, { initialValue: [] });
  protected readonly companies = computed(() => visibleCompanies(this.allCompanies()).slice(0, COMPANIES));
  protected readonly maxRating = MAX_RATING;
  protected readonly quickSearches = ['Chairs', 'Speakers', 'Tents', 'Lighting', 'Tables', 'Stages'];
  protected readonly serviceSections = [
    { title: 'Venues', text: 'Halls and outdoor spaces for your event.', link: '/venues', image: '/images/venue.jpg' },
    { title: 'Services', text: 'Photography, sound, decoration and more.', link: '/services', image: '/images/service.jpg' },
    { title: 'Food and catering', text: 'Menus and catering teams.', link: '/catering', image: '/images/catering.jpg' },
    { title: 'Packages', text: 'Services bundled for one event.', link: '/services', image: '/images/package.jpg' },
  ];

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  private readonly products = signal<Product[]>([]);
  private readonly reviews = signal<Review[]>([]);

  protected readonly productRows = computed(() => {
    const products = this.products();
    const counts = new Map<string, number>();
    for (const r of this.reviews()) counts.set(r.targetId, (counts.get(r.targetId) ?? 0) + 1);
    return [
      {
        title: 'Products for sale',
        subtitle: 'Own it for every event.',
        empty: 'No products for sale yet.',
        items: products.filter((p) => p.offerType !== 'rent').slice(0, ROW),
      },
      {
        title: 'Rent for your event days',
        subtitle: 'Pay by the day, returned after the event.',
        empty: 'No products for rent yet.',
        showRentPrice: true,
        items: products.filter((p) => p.offerType !== 'sale').slice(0, ROW),
      },
      {
        // TBD: real demand needs orders and rentals; the number of reviews stands in for it.
        title: 'Most requested',
        subtitle: 'The products customers review most.',
        empty: 'Popular products will appear here.',
        items: products
          .filter((p) => counts.has(p.id))
          .sort((a, b) => counts.get(b.id)! - counts.get(a.id)!)
          .slice(0, ROW),
      },
    ];
  });

  protected readonly latestReviews = computed(() =>
    this.reviews()
      .slice(-REVIEWS)
      .reverse()
      .map((r) => ({ ...r, product: this.products().find((p) => p.id === r.targetId) }))
      .filter((r) => r.product),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      products: this.productsApi.listForCustomers(),
      // Reviews are extra information: the products still show when they fail.
      reviews: this.reviewsApi
        .list({ targetType: PRODUCT_TARGET_TYPE })
        .pipe(catchError(() => of<Review[]>([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ products, reviews }) => {
          // Newest first: MockAPI ids count up, so a product added last shows at the top.
          this.products.set([...products].sort((a, b) => Number(b.id) - Number(a.id)));
          this.reviews.set(reviews);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  /** Filled and empty stars for a review rating (visual only; screen readers get the number). */
  protected stars(rating: number): string {
    const filled = Math.max(0, Math.min(MAX_RATING, Math.round(rating)));
    return '★'.repeat(filled) + '☆'.repeat(MAX_RATING - filled);
  }

}

/** Picks a line icon for an equipment category from its name (display only). */
function categoryIcon(name: string): IconName {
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
