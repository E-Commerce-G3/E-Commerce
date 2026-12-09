import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Product } from '../../../models/product';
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
@Component({
  selector: 'app-compare-products',
  imports: [RouterLink],
  templateUrl: './compare-products.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './compare-products.css'],
})
export class CompareProducts {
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

  private navigate(ids: string[]): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ids: ids.join(',') || null },
    });
  }
}
