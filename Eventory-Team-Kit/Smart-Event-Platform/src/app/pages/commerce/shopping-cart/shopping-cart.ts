import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { CurrencyNote, MoneyPipe } from '../../../shared/i18n/locale';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, switchMap } from 'rxjs';
import type { Cart, CartItem, CartSelection, RentalDates } from '../../../models/cart';
import { CartsApi } from '../../../services/carts-api';
import type { CatalogProduct } from '../../../services/product-catalog';

import { buildLine, totalJod, type CartLine } from '../cart-pricing';
import { AuthService } from '../../../services/auth';
import { isRentable, rentalCost, rentalDays } from '../../../services/rental-rules';
import { requireCustomerSession } from '../cart-identity';
import { CommerceCatalog, UNDELIVERABLE } from '../commerce-catalog';
import { CommerceSellers } from '../commerce-sellers';
import { GuestCart } from '../guest-cart';
import { UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid, UiStickyBar } from '../../../shared/ui';
import { CartAiPanel, type CartAiLine } from './cart-ai-panel';

@Component({
  selector: 'app-shopping-cart',
  imports: [DatePipe, NgTemplateOutlet, RouterLink, MoneyPipe, CurrencyNote, UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid, UiStickyBar, CartAiPanel],
  templateUrl: './shopping-cart.html',
  styleUrl: './shopping-cart.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShoppingCart {
  private readonly cartsApi = inject(CartsApi);
  private readonly catalog = inject(CommerceCatalog);
  private readonly sellers = inject(CommerceSellers);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly guestCart = inject(GuestCart);

  private readonly customerId = this.route.snapshot.data['customerId'] as string;
  private readonly carts = signal<Cart[]>([]);
  private readonly products = signal(new Map<string, CatalogProduct | null>());
  private readonly stock = signal(new Map<string, Map<string, number | null>>());
  /** Products whose seller has no approved delivery partner (their checkout rule, shown here early). */
  private readonly undeliverable = signal(new Set<string>());
  protected readonly sellerNames = toSignal(toObservable(this.products).pipe(
    switchMap(products => this.sellers.readNames([...products.values()].flatMap(product =>
      product?.companyId ? [product.companyId] : [],
    ))),
  ), { initialValue: new Map<string, string>() });

  /** Guest checkout: a signed-out shopper's cart is kept in this browser. */
  protected readonly guest = !this.customerId;
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly pending = signal<string | null>(null);
  protected readonly quantityErrors = signal<Record<string, string>>({});

  protected readonly lines = computed(() =>
    this.carts().flatMap(cart =>
      cart.items.map(item => {
        const product = this.products().get(item.productId);
        const stock = this.stock().get(cart.id)?.get(item.productId) ?? null;
        const estimate = cart.type === 'rent' ? estimateRental(cart.rentalDates, item, product) : undefined;
        const line = buildLine(cart, item, this.carts(), product, stock, estimate);
        if (cart.type === 'sale' && product && !line.issue && this.undeliverable().has(product.id)) line.issue = UNDELIVERABLE;
        return line;
      }),
    ),
  );
  protected readonly purchaseLines = computed(() => this.lines().filter(line => line.cart.type === 'sale'));
  protected readonly rentalGroups = computed(() =>
    this.carts().filter(cart => cart.type === 'rent').map(cart => {
      const lines = this.lines().filter(line => line.cart.id === cart.id);
      return {
        cart,
        lines,
        days: lines[0]?.days ?? null,
        total: totalJod(lines),
        available: lines.every(line => !line.issue),
      };
    }),
  );
  /** Redesign v2 (view only): purchase lines grouped by seller, using the names the page already reads. */
  protected readonly purchaseGroups = computed(() => {
    const groups = new Map<string, CartLine[]>();
    for (const line of this.purchaseLines()) {
      const key = line.product?.companyId ?? '';
      groups.set(key, [...(groups.get(key) ?? []), line]);
    }
    return [...groups].map(([companyId, lines]) => ({
      companyId,
      name: companyId ? this.sellerNames().get(companyId) || 'Eventory partner' : 'Eventory partner',
      lines,
    }));
  });
  /** Redesign v2 (view only): units across the purchase lines, for the summary. */
  protected readonly purchaseUnits = computed(() =>
    this.purchaseLines().reduce((sum, line) => sum + line.item.quantity, 0),
  );
  protected readonly purchaseTotal = computed(() => totalJod(this.purchaseLines()));
  protected readonly purchaseAvailable = computed(() =>
    this.purchaseLines().length > 0 && this.purchaseLines().every(line => !line.issue),
  );

  /** #3 and #6 inline: what the AI panel is told about the cart. */
  protected readonly aiLines = computed((): CartAiLine[] =>
    this.lines().flatMap(line => line.product ? [{
      name: line.product.name,
      quantity: line.item.quantity,
      mode: line.cart.type === 'rent' && line.cart.rentalDates
        ? `rent ${line.cart.rentalDates.startDate} to ${line.cart.rentalDates.endDate}`
        : 'buy',
    }] : []),
  );

  /** An AI card added an item: reload quietly so the new line shows without the skeleton. */
  protected async aiAdded(): Promise<void> {
    try {
      await this.refresh();
      this.notice.set('Item added to your cart.');
    } catch {
      this.actionError.set('The item was added, but the cart did not refresh. Refresh your cart to see it.');
    }
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    this.actionError.set('');
    try {
      await this.refresh();
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected async updateQuantity(line: CartLine, input: HTMLInputElement): Promise<void> {
    if (this.pending()) return;

    const quantity = input.valueAsNumber;
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      this.setQuantityError(line.key, 'Enter a whole number of at least 1.');
      return;
    }

    this.setQuantityError(line.key, '');
    await this.perform(line.key, async () => {
      await this.refresh();
      const latest = this.lines().find(candidate => candidate.key === line.key);
      if (!latest) {
        this.actionError.set('This item was already removed from your cart.');
        return;
      }
      if (latest.unitPrice === null || latest.days === null || latest.stock < quantity) {
        this.setQuantityError(line.key, latest.stock < quantity && latest.stock > 0
          ? `Only ${latest.stock} available for this item.`
          : latest.issue ?? 'This product is currently unavailable.');
        return;
      }

      const items = latest.cart.items.map(item => item.productId === line.item.productId
        ? { ...item, quantity }
        : item);
      await this.saveSelection(latest.cart, items);
      this.notice.set('Quantity updated.');
    });
  }

  protected async remove(line: CartLine): Promise<void> {
    await this.perform(line.key, async () => {
      if (this.guest) {
        this.guestCart.save(this.guestCart.items().filter(item => item.productId !== line.item.productId));
        await this.refresh();
        this.notice.set('Item removed from your cart.');
        return;
      }
      let cart: Cart;
      try {
        cart = await firstValueFrom(this.cartsApi.getById(line.cart.id));
      } catch (error) {
        if (!(error instanceof HttpErrorResponse) || error.status !== 404) throw error;
        this.carts.update(carts => carts.filter(record => record.id !== line.cart.id));
        return;
      }

      if (cart.customerId !== this.customerId) {
        throw new Error('Cannot edit a different customer’s cart.');
      }
      const items = cart.items.filter(item => item.productId !== line.item.productId);
      if (items.length) {
        await this.saveSelection(cart, items);
      } else {
        await requireCustomerSession(this.auth, this.customerId);
        await firstValueFrom(this.cartsApi.delete(cart.id));
        this.carts.update(carts => carts.filter(record => record.id !== cart.id));
      }
      this.notice.set('Item removed from your cart.');
    });
  }

  protected async checkout(rentalCartId?: string): Promise<void> {
    await this.perform('checkout', async () => {
      await this.refresh();
      const available = rentalCartId
        ? this.rentalGroups().some(group => group.cart.id === rentalCartId && group.available)
        : this.purchaseAvailable();
      if (!available) {
        this.actionError.set('Availability changed. Review your cart before checking out.');
        return;
      }

      await this.router.navigate(rentalCartId ? ['/rentals/checkout'] : ['/checkout'], {
        queryParams: rentalCartId ? { cartId: rentalCartId } : undefined,
      });
    });
  }

  private async refresh(): Promise<void> {
    const carts = this.guest
      ? this.guestCart.carts()
      : await firstValueFrom(this.cartsApi.listByCustomer(this.customerId));
    const { products, stock } = await this.catalog.readCart(carts);
    const sale = carts.filter(cart => cart.type === 'sale').flatMap(cart => cart.items.map(item => products.get(item.productId)));
    this.undeliverable.set(await this.catalog.undeliverable(sale).catch(() => new Set<string>()));
    this.products.set(products);
    this.stock.set(stock);
    this.carts.set(carts);
  }

  private async saveSelection(cart: Cart, items: CartItem[]): Promise<void> {
    const selection: CartSelection = cart.type === 'sale'
      ? { type: 'sale', rentalDates: null, items }
      : { type: 'rent', rentalDates: cart.rentalDates, items };
    if (this.guest) {
      this.guestCart.save(items);
      this.carts.set(this.guestCart.carts());
      return;
    }
    await requireCustomerSession(this.auth, this.customerId);
    const saved = await firstValueFrom(this.cartsApi.update(cart.id, selection));
    this.carts.update(carts => carts.map(record => record.id === saved.id ? saved : record));
  }

  private async perform(key: string, action: () => Promise<void>): Promise<void> {
    if (this.pending()) return;
    this.pending.set(key);
    this.notice.set('');
    this.actionError.set('');
    try {
      if (!this.guest) await requireCustomerSession(this.auth, this.customerId);
      await action();
    } catch {
      this.actionError.set('We couldn’t finish that action. Refresh your cart and try again.');
    } finally {
      this.pending.set(null);
    }
  }

  private setQuantityError(key: string, message: string): void {
    this.quantityErrors.update(errors => ({ ...errors, [key]: message }));
  }
}

function estimateRental(dates: RentalDates | null, item: CartItem, product: CatalogProduct | null | undefined) {
  const days = dates ? rentalDays(dates.startDate, dates.endDate) : 0;
  // Commerce cart dates require the end to follow the start.
  if (days < 2) return { days: null, totalFils: null };
  const totalFils = product && isRentable(product)
    ? Math.round(rentalCost(product, days, item.quantity).cost * 1000)
    : null;
  return { days, totalFils };
}
