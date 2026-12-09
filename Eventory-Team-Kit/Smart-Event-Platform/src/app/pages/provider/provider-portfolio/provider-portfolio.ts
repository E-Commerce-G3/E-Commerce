import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../../models/company';
import type { Review } from '../../../models/review';
import { CateringApi } from '../../../services/catering-api';
import { ReviewsApi, averageRating } from '../../../services/reviews-api';
import { ProductsApi } from '../../../services/products-api';
import { OrdersApi } from '../../../services/orders-api';
import { RentalsApi } from '../../../services/rentals-api';
import { BookingsApi, bookingListingKey } from '../../../services/bookings-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import { CurrentCompany } from '../../../shared/current-company';
import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid } from '../../../shared/ui';

type PortfolioState = 'loading' | 'ready' | 'missing' | 'error';
type ReviewState = 'loading' | 'ready' | 'partial' | 'error';
type AttributedReview = Review & { subject: string };
type CompletedWork = { id: string; label: string; summary: string };

@Component({
  selector: 'app-provider-portfolio',
  imports: [RouterLink, UiPageHeader, UiIcon, UiEmptyState, UiSkeletonGrid],
  templateUrl: './provider-portfolio.html',
  styleUrls: ['../../company/dashboard.css', './provider-portfolio.css'],
})
export class ProviderPortfolio {
  private readonly currentCompany = inject(CurrentCompany);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  protected readonly equipment = inject(ActivatedRoute).snapshot.data['equipmentPortfolio'] === true;
  protected readonly profileLink = this.equipment ? '/company/profile' : '/provider/profile';
  private readonly providerCatalogs = [
    ['service', inject(ServicesApi)],
    ['venue', inject(VenuesApi)],
    ['catering', inject(CateringApi)],
  ] as const;

  protected readonly company = signal<Company | null>(null);
  protected readonly portfolioState = signal<PortfolioState>('loading');
  protected readonly reviewState = signal<ReviewState>('loading');
  protected readonly reviews = signal<AttributedReview[]>([]);
  protected readonly rating = computed(() => averageRating(this.reviews()
    .filter((review) => Number.isFinite(Number(review.rating)) && review.rating >= 1 && review.rating <= 5)));
  protected readonly completedWork = signal<CompletedWork[]>([]);
  protected readonly workState = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly brokenImages = signal<ReadonlySet<string>>(new Set());
  protected readonly gallery = computed(() => [
    ...new Set(
      (this.company()?.gallery ?? []).map((url) => url.trim()).filter((url) => /^https?:\/\/\S+$/i.test(url)),
    ),
  ]);

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.portfolioState.set('loading');
    try {
      const company = await this.currentCompany.company();
      this.company.set(company);
      this.portfolioState.set(company ? 'ready' : 'missing');
      if (company) await Promise.all([this.loadReviews(company), this.loadWork(company)]);
    } catch {
      this.portfolioState.set('error');
    }
  }

  protected async loadReviews(company: Company): Promise<void> {
    this.reviewState.set('loading');
    this.reviews.set([]);
    try {
      const reviews = await firstValueFrom(this.reviewsApi.list());
      const profileReviews = reviews
        .filter((review) => review.targetType === 'company' && review.targetId === company.id)
        .map((review) => ({ ...review, subject: company.name }));

      // Each catalog has its own ID space. Match the review type and the listing's owner.
      const catalogs = this.equipment
        ? ([['product', this.productsApi]] as const)
        : this.providerCatalogs;
      const listingReviews = await Promise.allSettled(
        catalogs.map(async ([type, catalog]) => {
          const matchingType = reviews.filter((review) => review.targetType === type);
          if (!matchingType.length) return [];

          const owned = await firstValueFrom<{ id: string; name: string }[]>(
            catalog.list({ companyId: company.id }),
          );
          const names = new Map(owned.map((entry) => [entry.id, entry.name]));
          return matchingType.flatMap((review) => {
            const subject = names.get(review.targetId);
            return subject === undefined ? [] : [{ ...review, subject }];
          });
        }),
      );

      this.reviews.set([
        ...profileReviews,
        ...listingReviews.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])),
      ]);
      this.reviewState.set(
        listingReviews.some((result) => result.status === 'rejected') ? 'partial' : 'ready',
      );
    } catch {
      this.reviewState.set('error');
    }
  }

  protected async loadWork(company: Company): Promise<void> {
    this.workState.set('loading');
    try {
      if (this.equipment) {
        const [orders, rentals, products] = await Promise.all([
          firstValueFrom(this.ordersApi.listByCompany(company.id)),
          firstValueFrom(this.rentalsApi.listByCompany(company.id)),
          firstValueFrom(this.productsApi.list({ companyId: company.id })).catch(() => []),
        ]);
        const names = new Map(products.map((product) => [product.id, product.name]));
        this.completedWork.set([
          ...orders.filter((order) => order.status === 'delivered').reverse().map((order) => ({
            id: 'order-' + order.id,
            label: 'Order #' + order.id,
            summary: order.items.map((item) => item.productName).join(', '),
          })),
          ...rentals.filter((rental) => ['returned', 'returnedEarly'].includes(rental.status)).reverse().map((rental) => ({
            id: 'rental-' + rental.id,
            label: 'Rental #' + rental.id,
            summary: rental.productName || names.get(rental.productId) || 'Product unavailable',
          })),
        ]);
      } else {
        const [bookings, ...catalogs] = await Promise.all([
          this.bookingsApi.list({ providerId: company.id }),
          ...this.providerCatalogs.map(async ([bookingType, catalog]) => {
            const listings = await firstValueFrom<{ id: string; name: string }[]>(catalog.list({ companyId: company.id }))
              .catch(() => []);
            return listings.map((listing) => [
              bookingListingKey({ bookingType, providerId: company.id, itemId: listing.id }), listing.name,
            ] as const);
          }),
        ] as const);
        const names = new Map(catalogs.flat());
        this.completedWork.set(bookings.filter((booking) => booking.status === 'completed')
          .sort((a, b) => b.date.localeCompare(a.date)).map((booking) => ({
            id: booking.id,
            label: names.get(bookingListingKey(booking)) ?? 'Booking #' + booking.id,
            summary: booking.date,
          })));
      }
      this.workState.set('ready');
    } catch {
      this.workState.set('error');
    }
  }

  protected markImageUnavailable(image: string): void {
    this.brokenImages.update((urls) => new Set(urls).add(image));
  }
}
