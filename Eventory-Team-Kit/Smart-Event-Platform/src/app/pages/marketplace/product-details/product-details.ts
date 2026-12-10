import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, firstValueFrom, forkJoin, from, map, of, switchMap, tap } from 'rxjs';
import type { Cart } from '../../../models/cart';
import { AuthService } from '../../../services/auth';
import { CartsApi } from '../../../services/carts-api';
import { GuestCart } from '../../commerce/guest-cart';
import { Product } from '../../../models/product';
import { WishlistItem } from '../../../models/wishlist';
import { ProductsApi } from '../../../services/products-api';
import { availabilityLabel, availabilityProblem, availabilityWindow, isSwitchedOn } from '../../../services/product-availability';
import { InventoryApi } from '../../../services/inventory-api';
import type { InventoryBalance } from '../../../services/inventory-stock';
import { todayIso } from '../../../services/rental-rules';
import { WishlistsApi } from '../../../services/wishlists-api';
import { MoneyPipe } from '../../../shared/i18n/locale';
import {
  Highlight,
  UiHighlights,
  UiIcon,
  UiListingCard,
  UiPhotoMosaic,
  UiReserveCard,
  UiScroller,
  UiEmptyState,
  UiStickyBar,
} from '../../../shared/ui';
import {
  PRODUCT_ITEM_TYPE,
} from '../../company/company-manage-products/product-options';
import { MarketplaceDirectory } from '../marketplace-directory';
import { ProductComments } from './product-comments';
import { ProductReviews } from './product-reviews';
import { SupplierScoreBadge } from '../../ai/a/supplier-score/supplier-score-card';

// Page 07 — Product Details. Owner: P4 — Saif. Task: SAI-04 in tasks/saif.md.
// Buy adds the product to Ahmad's sale cart (CartsApi, AHM-01); Rent opens Ghaith's rental details.
// The signed-in uid comes from Abdallah's AuthService. Reviews and comments (SAI-05) are child components.
@Component({
  selector: 'app-product-details',
  imports: [
    RouterLink,
    ProductReviews,
    ProductComments,
    MoneyPipe,
    UiIcon,
    UiHighlights,
    UiListingCard,
    UiPhotoMosaic,
    UiReserveCard,
    UiScroller,
    UiEmptyState,
    UiStickyBar,
    SupplierScoreBadge,
  ],
  templateUrl: './product-details.html',
  styleUrl: './product-details.css',
})
export class ProductDetails {
  private readonly productsApi = inject(ProductsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly wishlistsApi = inject(WishlistsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  private readonly cartsApi = inject(CartsApi);
  private readonly guestCart = inject(GuestCart);
  private readonly router = inject(Router);
  private readonly companies = toSignal(inject(MarketplaceDirectory).companies$, { initialValue: [] });

  protected readonly Math = Math;
  protected readonly state = signal<'loading' | 'error' | 'missing' | 'ready'>('loading');
  protected readonly product = signal<Product | null>(null);
  protected readonly balance = signal<InventoryBalance | null>(null);
  protected readonly similar = signal<Product[]>([]);
  protected readonly saved = signal<WishlistItem | null>(null);
  protected readonly wishlistBusy = signal(false);
  protected readonly wishlistError = signal('');
  protected readonly quantity = signal<number | null>(1);
  protected readonly cartBusy = signal(false);
  protected readonly cartError = signal('');
  private id = '';

  protected readonly company = computed(() =>
    this.companies().find((c) => c.id === this.product()?.companyId),
  );
  // TBD (team decision): `specifications` is read as { name: value }, `availability` as { available }.
  protected readonly specs = computed(() => {
    const value = this.product()?.specifications;
    return value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [];
  });
  protected readonly available = computed(() => {
    const p = this.product();
    const inWindow = !availabilityProblem(availabilityWindow(p), todayIso());
    return !!p && p.offerType !== 'rent' && isSwitchedOn(p) && (this.balance()?.saleAvailable ?? 0) > 0 && inWindow;
  });
  protected readonly rentAvailable = computed(() => {
    const product = this.product();
    const { until } = availabilityWindow(product);
    return !!product && product.offerType !== 'sale' && isSwitchedOn(product) &&
      (!until || until >= todayIso()) && (this.balance()?.available ?? 0) > 0;
  });
  protected readonly availabilityText = computed(() => availabilityLabel(availabilityWindow(this.product())));

  protected readonly quantityError = computed(() => {
    const n = this.quantity();
    const stock = this.balance()?.saleAvailable ?? 0;
    if (n !== null && Number.isInteger(n) && n > 0 && n <= stock) return '';
    return `Enter a whole number from 1 to ${stock}.`;
  });

  // Redesign v2 view state (template only; no data is read or written here).
  /** Buy/rent switch, shown only when the product is offered for both. */
  protected readonly mode = signal<'buy' | 'rent'>('rent');
  /** The offer the reserve card shows: fixed for sale-only or rent-only products. */
  protected readonly offer = computed<'buy' | 'rent'>(() => {
    const type = this.product()?.offerType;
    return type === 'sale' ? 'buy' : type === 'rent' ? 'rent' : this.mode();
  });
  protected readonly bothOffers = computed(() => {
    const type = this.product()?.offerType;
    return !!type && type !== 'sale' && type !== 'rent';
  });
  /** Quantity × sale price for the buy breakdown; null while the quantity is invalid. */
  protected readonly buyTotal = computed(() => {
    const p = this.product();
    const n = this.quantity();
    return p && n !== null && !this.quantityError() ? p.salePrice * n : null;
  });
  /** Rental terms worth showing: placeholder text ("Test terms") and bare URLs are hidden. */
  protected readonly terms = computed(() => {
    const p = this.product();
    const text = (p?.offerType !== 'sale' && p?.rentalTerms?.trim()) || '';
    return /^test terms\.?$/i.test(text) || /^https?:\/\/\S+$/i.test(text) ? '' : text;
  });
  protected readonly highlights = computed<Highlight[]>(() => {
    const p = this.product();
    if (!p) return [];
    const items: Highlight[] = [
      {
        icon: 'calendar',
        title: this.available() || this.rentAvailable() ? 'Available' : 'Not available right now',
        text: this.availabilityText() || 'No date limits set by the company.',
      },
      { icon: 'truck', title: 'Delivered by a partner', text: "The company's delivery partner brings it. Delivery is 15% of the items, added at checkout." },
      { icon: 'tag', title: this.offerText(p.offerType), text: this.balance() ? `${this.balance()!.available} available now` : undefined },
    ];
    if (p.condition?.trim()) {
      const condition = p.condition.trim();
      items.push({ icon: 'check', title: `Condition: ${condition.charAt(0).toUpperCase()}${condition.slice(1)}` });
    }
    return items;
  });

  /** Mobile sticky bar: scrolls the inline reserve card into view. */
  protected showReserveCard(): void {
    document.getElementById('reserve')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Seller name for a similar-item card, from the company list the page already loads. */
  protected companyName(companyId: string): string {
    return this.companies().find((c) => c.id === companyId)?.name || 'Eventory partner';
  }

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

  /** "For sale", "For rent" or "For sale and rent" for the host line. */
  protected offerText(offerType: string): string {
    return offerType === 'rent' ? 'For rent' : offerType === 'sale' ? 'For sale' : 'For sale and rent';
  }

  protected retry(): void {
    this.reset(this.id);
    this.fetch(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.show(result));
  }

  /** Adds the chosen quantity to the customer's sale cart (one sale cart, one line per product). */
  protected async buy(): Promise<void> {
    const product = this.product();
    const quantity = this.quantity();
    if (!product || !this.available() || this.cartBusy() || this.quantityError() || quantity === null) return;
    // Guest checkout: a signed-out shopper's cart lives in this browser until they sign in.
    if ((await this.auth.sessionAccess().catch(() => undefined)) === null) {
      this.guestCart.add(product.id, quantity);
      await this.router.navigateByUrl('/cart');
      return;
    }
    const uid = await this.signedInUid('cart');
    if (!uid) return;
    this.cartBusy.set(true);
    this.cartError.set('');
    try {
      const current = await firstValueFrom(this.productsApi.getForCustomer(product.id));
      const [carts, inventory] = await Promise.all([
        firstValueFrom(this.cartsApi.listByCustomer(uid)),
        firstValueFrom(this.inventory.readForProducts([current])),
      ]);
      const balance = inventory.get(product.id) ?? null;
      if (this.id !== product.id) return;
      this.balance.set(balance);
      const cart = carts.find((c): c is Cart & { type: 'sale' } => c.type === 'sale');
      const alreadyInCart = cart?.items.find((item) => item.productId === product.id)?.quantity ?? 0;
      if (current.offerType === 'rent' || !isSwitchedOn(current) ||
        availabilityProblem(availabilityWindow(current), todayIso()) ||
        alreadyInCart + quantity > (balance?.saleAvailable ?? 0)) {
        this.product.set(current);
        this.cartError.set('This quantity is no longer available. Check the current stock.');
        return;
      }
      if (cart) {
        const line = cart.items.find((item) => item.productId === product.id);
        const items = line
          ? cart.items.map((item) =>
              item.productId === product.id ? { ...item, quantity: item.quantity + quantity } : item,
            )
          : [...cart.items, { productId: product.id, quantity }];
        await firstValueFrom(this.cartsApi.update(cart.id, { type: 'sale', rentalDates: null, items }));
      } else {
        await firstValueFrom(
          this.cartsApi.create({
            customerId: uid,
            type: 'sale',
            rentalDates: null,
            items: [{ productId: product.id, quantity }],
          }),
        );
      }
      await this.router.navigateByUrl('/cart');
    } catch {
      this.cartError.set('The product was not added to your cart. Try again.');
    } finally {
      this.cartBusy.set(false);
    }
  }

  /**
   * The signed-in customer's uid. A guest is sent to Login (and back here afterwards); a company,
   * provider or admin account gets a message instead, so no cart or wishlist record is written.
   */
  private async signedInUid(action: 'cart' | 'wishlist'): Promise<string | null> {
    const access = await this.auth.sessionAccess().catch(() => undefined);
    if (access === null) {
      await this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return null;
    }
    if (!access || access.isAdmin || access.account?.accountType !== 'customer') {
      const message = 'Buying and wishlists are for customer accounts.';
      (action === 'cart' ? this.cartError : this.wishlistError).set(message);
      return null;
    }
    return access.user.uid;
  }

  protected async toggleWishlist(): Promise<void> {
    const product = this.product();
    if (!product || this.wishlistBusy()) return;
    const customerId = await this.signedInUid('wishlist');
    if (!customerId) return;
    const saved = this.saved();
    const request: Observable<WishlistItem | null> = saved
      ? this.wishlistsApi.remove(saved.id).pipe(map(() => null))
      : this.wishlistsApi.add({
          customerId,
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
    this.balance.set(null);
    this.similar.set([]);
    this.saved.set(null);
    this.mode.set('rent');
    this.quantity.set(1);
    this.wishlistError.set('');
    this.cartError.set('');
  }

  private fetch(id: string) {
    return this.productsApi.getForCustomer(id).pipe(
      switchMap((product) =>
        forkJoin({
          product: of(product),
          balance: this.inventory.readForProducts([product]).pipe(
            map((balances) => balances.get(product.id) ?? null),
            catchError(() => of(null)),
          ),
          // Extras: the page still works when they fail.
          similar: this.productsApi
            .listForCustomers({ categoryId: product.categoryId })
            .pipe(catchError(() => of<Product[]>([]))),
          saved: from(this.auth.ready()).pipe(
            switchMap((user) =>
              user ? this.wishlistsApi.find(user.uid, product.id, PRODUCT_ITEM_TYPE) : of(null),
            ),
            catchError(() => of(null)),
          ),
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
      'missing' | 'error' | { product: Product; balance: InventoryBalance | null; similar: Product[]; saved: WishlistItem | null },
  ): void {
    if (typeof result === 'string') {
      this.state.set(result);
      return;
    }
    this.product.set(result.product);
    this.balance.set(result.balance);
    this.similar.set(result.similar.filter((p) => p.id !== result.product.id).slice(0, 3));
    this.saved.set(result.saved);
    this.state.set('ready');
  }
}
