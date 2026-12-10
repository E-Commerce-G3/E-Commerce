import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { catchError, firstValueFrom, forkJoin, map, of } from 'rxjs';
import { Product } from '../../../models/product';
import { AiError } from '../../../services/ai-api';
import { AiApiA, type OfferComparisonResult } from '../../../services/ai-api.a';
import { AiCards } from '../../../shared/ai/ai-cards';
import { dateErrors, todayIso } from '../../ai/a/form-checks';

/** `YYYY-MM-DD` plus a number of days. */
function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
import { Review } from '../../../models/review';
import { ProductsApi } from '../../../services/products-api';
import { ReviewsApi, averageRating } from '../../../services/reviews-api';
import {
  MAX_COMPARE,
  PRODUCT_TARGET_TYPE,
} from '../../company/company-manage-products/product-options';
import { MarketplaceDirectory } from '../marketplace-directory';

// TBD (team decision): `specifications` is read as { name: value }.
function specsOf(p: Product): Record<string, unknown> {
  const value = p.specifications;
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

// "size" has no field of its own in `products`; it is read from the specifications.
const isSize = (key: string) => key.trim().toLowerCase() === 'size';

// Page 08 — Compare Products. Owner: P4 — Saif. Task: SAI-06 in tasks/saif.md.
// The selection lives in the URL (?ids=1,2), so a comparison can be reloaded and shared.
import { UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-compare-products',
  imports: [RouterLink, FormsModule, AiCards, UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid],
  templateUrl: './compare-products.html',
  styleUrls: ['../../saif-ai.css', './compare-products.css'],
})
export class CompareProducts {
  /** Redesign v2 (view only): one dot per comparison slot. */
  protected slots(): number[] {
    return Array.from({ length: this.max }, (_, i) => i);
  }

  private readonly productsApi = inject(ProductsApi);
  private readonly reviewsApi = inject(ReviewsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  // Seller names from Amani's companies (hidden listings too); empty while loading or on error.
  private readonly companies = toSignal(inject(MarketplaceDirectory).companies$, { initialValue: [] });

  protected readonly max = MAX_COMPARE;
  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  private readonly products = signal<Product[]>([]);
  private readonly reviews = signal<Review[]>([]);
  private readonly ids = toSignal(
    this.route.queryParamMap.pipe(
      map((q) => [...new Set((q.get('ids') ?? '').split(',').filter(Boolean))]),
    ),
    { initialValue: [] as string[] },
  );

  protected readonly selected = computed(() =>
    this.ids()
      .map((id) => this.products().find((p) => p.id === id))
      .filter((p): p is Product => !!p)
      .slice(0, MAX_COMPARE),
  );
  protected readonly options = computed(() =>
    this.products().filter((p) => !this.selected().includes(p)),
  );

  protected readonly rows = computed(() => {
    const selected = this.selected();
    const row = (label: string, value: (p: Product) => string) => ({
      label,
      values: selected.map(value),
    });
    const price = (amount: number, offered: boolean) => (offered ? `${amount} JOD` : '—');
    const spec = (p: Product, match: (key: string) => boolean) => {
      const entry = Object.entries(specsOf(p)).find(([key]) => match(key));
      return entry ? String(entry[1]) : '—';
    };
    const keys = [...new Set(selected.flatMap((p) => Object.keys(specsOf(p))))].filter(
      (k) => !isSize(k),
    );
    return [
      row(
        'Company',
        (p) => this.companies().find((c) => c.id === p.companyId)?.name ?? 'Unknown company',
      ),
      row('Sale price', (p) => price(p.salePrice, p.offerType !== 'rent')),
      row('Daily rental', (p) => price(p.dailyRentalPrice, p.offerType !== 'sale')),
      row('Weekly rental', (p) => price(p.weeklyRentalPrice, p.offerType !== 'sale')),
      row('Rating', (p) => {
        const rating = averageRating(this.reviews().filter((r) => r.targetId === p.id));
        return rating === null ? 'No reviews yet' : rating.toFixed(1);
      }),
      row('Availability', (p) => {
        // TBD (team decision): `availability` is read as { available: boolean }.
        const flag = (p.availability as { available?: boolean } | null)?.available;
        return flag !== false && Number(p.quantity) > 0 ? 'Available' : 'Unavailable';
      }),
      row('Size', (p) => spec(p, isSize)),
      ...keys.map((key) => row(key, (p) => spec(p, (k) => k === key))),
    ];
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      products: this.productsApi.listForCustomers(),
      // Ratings are extra information: the table still works when reviews fail.
      reviews: this.reviewsApi
        .list({ targetType: PRODUCT_TARGET_TYPE })
        .pipe(catchError(() => of<Review[]>([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ products, reviews }) => {
          this.products.set(products);
          this.reviews.set(reviews);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected add(select: HTMLSelectElement): void {
    const id = select.value;
    select.value = '';
    if (id && this.selected().length < MAX_COMPARE) {
      this.navigate([...this.selected().map((p) => p.id), id]);
    }
  }

  protected remove(id: string): void {
    this.navigate(
      this.selected()
        .map((p) => p.id)
        .filter((x) => x !== id),
    );
  }

  // AI Smart Offer Comparison (brief feature 4): ranks the products in the table for the
  // customer's quantity, dates and priorities. The AI server checks every value again.
  private readonly ai = inject(AiApiA);
  protected aiMode: 'rent' | 'buy' = 'rent';
  protected aiQuantity: number | null = 1;
  // Ready-to-use dates (tomorrow, for one day) so the customer only changes what differs.
  protected readonly today = todayIso();
  protected aiStart = addDays(this.today, 1);
  protected aiEnd = addDays(this.today, 2);
  protected aiCriteria = '';
  protected readonly aiBusy = signal(false);
  protected readonly aiError = signal('');
  protected readonly aiErrors = signal<Record<string, string>>({});
  protected readonly aiResult = signal<OfferComparisonResult | null>(null);

  protected async askAi(event: Event): Promise<void> {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!Number.isInteger(this.aiQuantity) || (this.aiQuantity ?? 0) < 1) {
      errors['quantity'] = 'Enter a whole number of at least 1.';
    }
    if (this.aiMode === 'rent') Object.assign(errors, dateErrors(this.aiStart, this.aiEnd));
    this.aiErrors.set(errors);
    if (Object.keys(errors).length || this.selected().length < 2) return;
    this.aiBusy.set(true);
    this.aiError.set('');
    this.aiResult.set(null);
    try {
      const rent = this.aiMode === 'rent';
      this.aiResult.set(
        await firstValueFrom(
          this.ai.compareOffers({
            productIds: this.selected().map((p) => p.id),
            mode: this.aiMode,
            quantity: this.aiQuantity!,
            startDate: rent ? this.aiStart : undefined,
            endDate: rent ? this.aiEnd : undefined,
            criteria: this.aiCriteria.trim(),
          }),
        ),
      );
    } catch (e) {
      this.aiError.set(e instanceof AiError ? e.message : 'The comparison failed. Try again.');
    } finally {
      this.aiBusy.set(false);
    }
  }

  /** Rent when every compared product can be rented, otherwise Buy. */
  protected readonly aiCanRent = computed(() => this.selected().every((p) => p.offerType !== 'sale'));
  protected readonly aiCanBuy = computed(() => this.selected().every((p) => p.offerType !== 'rent'));
  private readonly aiDefaultMode = effect(() => {
    if (!this.aiCanRent() && this.aiCanBuy()) this.aiMode = 'buy';
    else if (this.aiCanRent() && !this.aiCanBuy()) this.aiMode = 'rent';
  });

  private navigate(ids: string[]): void {
    this.aiResult.set(null);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ids: ids.join(',') || null },
    });
  }
}
