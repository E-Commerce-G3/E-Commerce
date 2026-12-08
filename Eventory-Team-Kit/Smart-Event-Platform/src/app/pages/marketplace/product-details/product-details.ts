import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { Product } from '../../../models/product';
import { WishlistItem } from '../../../models/wishlist';
import { ProductsApi } from '../../../services/products-api';
import { WishlistsApi } from '../../../services/wishlists-api';
import { Reveal } from '../../saif-reveal';
import {
  PRODUCT_ITEM_TYPE,
  SAMPLE_COMPANIES,
  TEST_CUSTOMER_ID,
} from '../../company/company-manage-products/product-options';
import { ProductComments } from './product-comments';
import { ProductReviews } from './product-reviews';

// Page 07 — Product Details. Owner: P4 — Saif. Task: SAI-04 in tasks/saif.md.
// "Add to cart" waits for Ahmad's cart service (AHM-01). Reviews and comments (SAI-05) are child components.
@Component({
  selector: 'app-product-details',
  imports: [RouterLink, ProductReviews, ProductComments, Reveal],
  templateUrl: './product-details.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './product-details.css'],
})
export class ProductDetails {
  private readonly productsApi = inject(ProductsApi);
  private readonly wishlistsApi = inject(WishlistsApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<'loading' | 'error' | 'missing' | 'ready'>('loading');
  protected readonly product = signal<Product | null>(null);
  protected readonly similar = signal<Product[]>([]);
  protected readonly selectedImage = signal(0);
  protected readonly brokenImages = signal<ReadonlySet<string>>(new Set());
  protected readonly saved = signal<WishlistItem | null>(null);
  protected readonly wishlistBusy = signal(false);
  protected readonly wishlistError = signal('');
  // Sent to the cart with the product once AHM-01 exists.
  protected readonly quantity = signal<number | null>(1);
  private id = '';

  protected readonly company = computed(() =>
    SAMPLE_COMPANIES.find((c) => c.id === this.product()?.companyId),
  );
  // TBD (team decision): `specifications` is read as { name: value }, `availability` as { available }.
  protected readonly specs = computed(() => {
    const value = this.product()?.specifications;
    return value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [];
  });
  protected readonly available = computed(() => {
    const p = this.product();
    const flag = (p?.availability as { available?: boolean } | null | undefined)?.available;
    return !!p && flag !== false && Number(p.quantity) > 0;
  });

  protected readonly quantityError = computed(() => {
    const n = this.quantity();
    const stock = Number(this.product()?.quantity);
    if (n !== null && Number.isInteger(n) && n > 0 && n <= stock) return '';
    return `Enter a whole number from 1 to ${stock}.`;
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('id') ?? ''),
        tap((id) => this.reset(id)),
        switchMap((id) => this.fetch(id)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => this.show(result));
  }

  protected retry(): void {
    this.reset(this.id);
    this.fetch(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.show(result));
  }

  protected imageFailed(url: string): void {
    this.brokenImages.update((urls) => new Set(urls).add(url));
  }

  protected toggleWishlist(): void {
    const product = this.product();
    if (!product || this.wishlistBusy()) return;
    const saved = this.saved();
    const request: Observable<WishlistItem | null> = saved
      ? this.wishlistsApi.remove(saved.id).pipe(map(() => null))
      : this.wishlistsApi.add({
          customerId: TEST_CUSTOMER_ID,
          itemId: product.id,
          itemType: PRODUCT_ITEM_TYPE,
        });
    this.wishlistBusy.set(true);
    this.wishlistError.set('');
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (item) => {
        // The visitor may have moved to another product while the request was running.
        if (product.id === this.id) this.saved.set(item);
        this.wishlistBusy.set(false);
      },
      error: () => {
        this.wishlistError.set('Your wishlist was not updated. Try again.');
        this.wishlistBusy.set(false);
      },
    });
  }

  private reset(id: string): void {
    this.id = id;
    this.state.set('loading');
    this.product.set(null);
    this.similar.set([]);
    this.saved.set(null);
    this.selectedImage.set(0);
    this.quantity.set(1);
    this.wishlistError.set('');
  }

  private fetch(id: string) {
    return this.productsApi.get(id).pipe(
      switchMap((product) =>
        forkJoin({
          product: of(product),
          // Extras: the page still works when they fail.
          similar: this.productsApi
            .list({ categoryId: product.categoryId })
            .pipe(catchError(() => of<Product[]>([]))),
          saved: this.wishlistsApi
            .find(TEST_CUSTOMER_ID, product.id, PRODUCT_ITEM_TYPE)
            .pipe(catchError(() => of(null))),
        }),
      ),
      catchError((error: unknown) =>
        of<'missing' | 'error'>(
          error instanceof HttpErrorResponse && error.status === 404 ? 'missing' : 'error',
        ),
      ),
    );
  }

  private show(
    result:
      'missing' | 'error' | { product: Product; similar: Product[]; saved: WishlistItem | null },
  ): void {
    if (typeof result === 'string') {
      this.state.set(result);
      return;
    }
    this.product.set(result.product);
    this.similar.set(result.similar.filter((p) => p.id !== result.product.id).slice(0, 3));
    this.saved.set(result.saved);
    this.state.set('ready');
  }
}
