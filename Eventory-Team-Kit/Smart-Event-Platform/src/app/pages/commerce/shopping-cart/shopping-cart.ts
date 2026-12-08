import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, isDevMode, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { Cart, CartItem, CartSelection, RentalDates } from '../../../models/cart';
import { CartsApi } from '../../../services/carts-api';

interface CartProduct {
  id: string;
  name: string;
  images?: string[];
  offerType: string;
  salePrice: number;
  dailyRentalPrice: number;
  quantity: number;
}

interface CartLine {
  key: string;
  cart: Cart;
  item: CartItem;
  product: CartProduct | null;
  stock: number;
  unitPrice: number | null;
  days: number | null;
  totalFils: number | null;
  issue: string | null;
}

@Component({
  selector: 'app-shopping-cart',
  imports: [DatePipe, DecimalPipe, NgTemplateOutlet, RouterLink],
  templateUrl: './shopping-cart.html',
  styleUrl: './shopping-cart.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShoppingCart {
  private readonly cartsApi = inject(CartsApi);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // Replace this development entry point with Abdallah's authenticated Firebase uid.
  private readonly customerId = getCartTestUid(this.route.snapshot.queryParamMap.get('cartTestUid'));
  private readonly carts = signal<Cart[]>([]);
  private readonly products = signal(new Map<string, CartProduct | null>());

  protected readonly needsSignIn = !this.customerId;
  protected readonly loading = signal(!!this.customerId);
  protected readonly loadError = signal(false);
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly pending = signal<string | null>(null);
  protected readonly quantityErrors = signal<Record<string, string>>({});
  protected readonly failedImages = signal(new Set<string>());

  protected readonly lines = computed(() =>
    this.carts().flatMap(cart =>
      cart.items.map(item => buildLine(cart, item, this.carts(), this.products().get(item.productId))),
    ),
  );
  protected readonly purchaseLines = computed(() => this.lines().filter(line => line.cart.type === 'sale'));
  protected readonly rentalGroups = computed(() =>
    this.carts().filter(cart => cart.type === 'rent').map(cart => {
      const lines = this.lines().filter(line => line.cart.id === cart.id);
      return {
        cart,
        lines,
        days: rentalDays(cart.rentalDates),
        total: totalJod(lines),
        available: lines.every(line => !line.issue),
      };
    }),
  );
  protected readonly purchaseTotal = computed(() => totalJod(this.purchaseLines()));
  protected readonly purchaseAvailable = computed(() =>
    this.purchaseLines().length > 0 && this.purchaseLines().every(line => !line.issue),
  );

  ngOnInit(): void {
    if (this.customerId) void this.load();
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

  protected markImageUnavailable(url: string): void {
    this.failedImages.update(images => new Set(images).add(url));
  }

  private async refresh(): Promise<void> {
    const carts = await firstValueFrom(this.cartsApi.listByCustomer(this.customerId));
    const productIds = new Set(carts.flatMap(cart => cart.items.map(item => item.productId)));
    const products = await Promise.all([...productIds].map(async id => [id, await this.getProduct(id)] as const));
    this.products.set(new Map(products));
    this.carts.set(carts);
  }

  // Page-local integration until Saif's ProductsApi is available (SAI-02).
  private getProduct(id: string): Promise<CartProduct | null> {
    const base = environment.api.products.trim().replace(/\/+$/, '');
    if (!base) throw new Error('Configure environment.api.products to load cart products.');

    return firstValueFrom(this.http.get<CartProduct>(`${base}/products/${encodeURIComponent(id)}`).pipe(
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
        ? of(null)
        : throwError(() => error)),
    ));
  }

  private async saveSelection(cart: Cart, items: CartItem[]): Promise<void> {
    const selection: CartSelection = cart.type === 'sale'
      ? { type: 'sale', rentalDates: null, items }
      : { type: 'rent', rentalDates: cart.rentalDates, items };
    const saved = await firstValueFrom(this.cartsApi.update(cart.id, selection));
    this.carts.update(carts => carts.map(record => record.id === saved.id ? saved : record));
  }

  private async perform(key: string, action: () => Promise<void>): Promise<void> {
    if (this.pending()) return;
    this.pending.set(key);
    this.notice.set('');
    this.actionError.set('');
    try {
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

function getCartTestUid(value: string | null): string {
  return isDevMode() && value && /^ahm02-[a-zA-Z0-9-]{1,64}$/.test(value) ? value : '';
}

function rentalDays(dates: RentalDates | null): number | null {
  if (!dates) return null;
  const start = parseDate(dates.startDate);
  const end = parseDate(dates.endDate);
  return end > start ? (end - start) / 86_400_000 : null;
}

function parseDate(value: string): number {
  const time = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time)
    && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}

function buildLine(
  cart: Cart, item: CartItem, carts: Cart[], product: CartProduct | null | undefined,
): CartLine {
  const days = cart.type === 'rent' ? rentalDays(cart.rentalDates) : 1;
  const offered = product?.offerType === cart.type || product?.offerType === 'both';
  const rate = cart.type === 'rent' ? product?.dailyRentalPrice : product?.salePrice;
  const unitPrice = offered && typeof rate === 'number' && Number.isFinite(rate) && rate >= 0 ? rate : null;
  const reservedInCart = cart.type === 'sale' ? carts
    .filter(other => other.type === 'sale' && other.id !== cart.id)
    .flatMap(other => other.items)
    .filter(other => other.productId === item.productId)
    .reduce((quantity, other) => quantity + other.quantity, 0) : 0;
  const catalogStock = product && Number.isSafeInteger(product.quantity) ? product.quantity : 0;
  const stock = Math.max(0, catalogStock - reservedInCart);

  let issue: string | null = null;
  if (!product) issue = 'This product is no longer listed.';
  else if (unitPrice === null) issue = 'This product is unavailable for this option.';
  else if (!stock) issue = 'Out of stock.';
  else if (item.quantity > stock) issue = `Only ${stock} available. Update the quantity or remove this item.`;
  else if (days === null) issue = 'This rental date range is invalid. Remove it and choose new dates.';

  return {
    key: `${cart.id}-${item.productId}`, cart, item, product: product ?? null, stock, unitPrice, days, issue,
    totalFils: issue || unitPrice === null || days === null
      ? null
      : Math.round(unitPrice * 1000) * item.quantity * days,
  };
}

function totalJod(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + (line.totalFils ?? 0), 0) / 1000;
}
