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
  UiEmptyState,
  UiIcon,
  UiListingCard,
  UiPhoto,
  UiSection,
  UiSkeletonGrid,
} from '../../../shared/ui';

const FEATURED = 8; // cards in the equipment grid (two full rows of four on desktop)
const COMPANIES = 4;
const REVIEWS = 3;

// Page 01 — Home Page. Owner: P4 — Saif. Task: SAI-09 in tasks/saif.md.
// The navigation bar and footer belong to the app shell (who builds them is a team decision).
// Featured companies come from Amani's CompaniesApi (visible listings only). Reworked 2026-12-09:
// one equipment grid instead of three overlapping rows; category rail, how-it-works and CTA removed.
@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    MoneyPipe,
    UiEmptyState,
    UiIcon,
    UiListingCard,
    UiPhoto,
    UiSection,
    UiSkeletonGrid,
  ],
  templateUrl: './home.html',
  styleUrls: ['./home-hero.css', './home.css', './home-sections.css'],
})
export class Home {
  private readonly productsApi = inject(ProductsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly directory = inject(MarketplaceDirectory);

  protected readonly offerLabel = offerLabel;
  /** Home features strip (public theme): each claim matches how the platform works today. */
  protected readonly features: { title: string; text: string; icon: IconName }[] = [
    { title: 'Delivered to you', text: "Each seller's delivery partner brings your order. Delivery is added at checkout.", icon: 'truck' },
    { title: 'Rent or buy', text: 'Own it, or rent it for exactly your event days.', icon: 'calendar' },
    { title: 'Stock checked', text: 'Availability is checked again before you pay.', icon: 'check' },
    { title: 'AI planner', text: 'A plan, budget and shopping list for your event.', icon: 'sparkles' },
  ];
  private readonly allCompanies = toSignal(this.directory.companies$, { initialValue: [] });
  protected readonly companies = computed(() => visibleCompanies(this.allCompanies()).slice(0, COMPANIES));
  protected readonly maxRating = MAX_RATING;
  protected readonly quickSearches = ['Chairs', 'Speakers', 'Tents', 'Lighting', 'Tables', 'Stages'];
  protected readonly serviceSections = [
    { title: 'Venues', text: 'Halls and outdoor spaces for your event.', link: '/venues', image: '/images/venue.jpg' },
    { title: 'Services', text: 'Photography, sound, decoration and more.', link: '/services', image: '/images/service.jpg' },
    { title: 'Food and catering', text: 'Menus and catering teams.', link: '/catering', image: '/images/catering.jpg' },
  ];

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  private readonly products = signal<Product[]>([]);
  private readonly reviews = signal<Review[]>([]);

  /** One equipment grid: products with a photo first, then the most reviewed, then the newest. */
  protected readonly featured = computed(() => {
    const counts = new Map<string, number>();
    for (const r of this.reviews()) counts.set(r.targetId, (counts.get(r.targetId) ?? 0) + 1);
    const hasPhoto = (p: Product) => (p.images?.length ? 1 : 0);
    return [...this.products()]
      .sort((a, b) => hasPhoto(b) - hasPhoto(a) || (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
      .slice(0, FEATURED);
  });

  /** Latest product reviews, one per product and text (test data repeats the same review). */
  protected readonly latestReviews = computed(() => {
    const seen = new Set<string>();
    return [...this.reviews()]
      .reverse()
      .map((r) => ({ ...r, product: this.products().find((p) => p.id === r.targetId) }))
      .filter((r) => {
        const key = `${r.targetId}|${r.review.trim().toLowerCase()}`;
        if (!r.product || !r.review.trim() || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, REVIEWS);
  });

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
