import { ChangeDetectionStrategy, Component, DestroyRef, Injector, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '../models/cart';
import { CartsApi } from '../services/carts-api';
import { InventoryApi } from '../services/inventory-api';
import { availabilityProblem, availabilityWindow, isSwitchedOn } from '../services/product-availability';
import { ProductsApi } from '../services/products-api';
import { todayIso } from '../services/rental-rules';
import { AiActions } from './ai/ai-actions';
import { UiIcon } from './ui/icon';

/**
 * Quick add on a product card (home redesign, 2026-12-10; the Olipop pattern). Put it inside a ui-listing-card with
 * the `cardAction` attribute: it sits on the photo and slides up when the card is hovered (always shown on touch).
 *
 * Sale products: re-reads the product and its stock like Product Details does, then adds one unit through the same
 * cart path the AI agent uses (AiActions: the guest cart when signed out, the customer's sale cart otherwise).
 * Checkout validates stock again. Rent-only products get a "Choose dates" link to their rental page instead.
 */
@Component({
  selector: 'app-quick-add',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (offerType() === 'rent') {
      <a class="qa" [routerLink]="['/rentals/details', productId()]" [attr.aria-label]="'Choose dates for ' + name()">
        <ui-icon name="calendar" [size]="16" /> <span>Choose dates</span>
      </a>
    } @else if (state() === 'done') {
      <a class="qa done" routerLink="/cart"><ui-icon name="check" [size]="16" /> <span>Added · View cart</span></a>
    } @else {
      <button type="button" class="qa" [class.busy]="state() === 'busy'" [attr.aria-label]="label()" (click)="add()">
        <ui-icon [name]="state() === 'error' ? 'alert' : 'cart'" [size]="16" /> <span>{{ text() }}</span>
      </button>
    }
    <span class="sr-only" aria-live="polite">{{ message() }}</span>
  `,
  styles: `
    :host { display: block; }
    .qa {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
      inline-size: 100%; min-block-size: 44px; padding: 0 var(--space-4); border: 0; border-radius: var(--radius-pill);
      background: var(--bg); color: var(--fg); box-shadow: 0 6px 20px rgba(5, 25, 34, 0.25);
      font: 600 var(--text-sm) / 1 var(--font-display); text-decoration: none; cursor: pointer;
      transition: background var(--motion-fast) var(--ease-standard), color var(--motion-fast) var(--ease-standard), transform var(--motion-fast) var(--ease-standard);
    }
    .qa:hover { background: var(--accent); color: var(--accent-on); }
    .qa:active { transform: scale(0.97); }
    .qa:focus-visible { outline: 2px solid var(--bg); outline-offset: 2px; box-shadow: var(--focus-ring); }
    .qa.busy { pointer-events: none; opacity: 0.85; }
    .qa.busy ui-icon { animation: qa-pulse 0.8s ease-in-out infinite alternate; }
    .qa.done { background: var(--brand-navy); color: var(--brand-on-navy); animation: qa-pop 0.35s var(--ease-standard); }
    .qa span { white-space: nowrap; }
    /* Narrow cards (two-column phone grid): a smaller button that stays on one line. */
    @container (max-width: 230px) { .qa { min-block-size: 36px; gap: 6px; padding: 0 var(--space-3); font-size: var(--text-xs); } }
    @keyframes qa-pulse { to { opacity: 0.3; } }
    @keyframes qa-pop { 0% { transform: scale(0.9); } 60% { transform: scale(1.04); } 100% { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .qa, .qa.done, .qa.busy ui-icon { animation: none; transition: none; } }
  `,
})
export class QuickAdd {
  readonly productId = input.required<string>();
  readonly name = input.required<string>();
  readonly offerType = input.required<string>();

  private readonly products = inject(ProductsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly actions = inject(AiActions);
  private readonly carts = inject(CartsApi);
  private readonly injector = inject(Injector);

  protected readonly state = signal<'idle' | 'busy' | 'done' | 'error'>('idle');
  protected readonly message = signal('');
  protected readonly text = computed(() =>
    ({ idle: 'Quick add', busy: 'Adding…', done: 'Added', error: this.message() || 'Try again' })[this.state()],
  );
  protected readonly label = computed(() => (this.state() === 'idle' ? `Add ${this.name()} to cart` : this.text()));
  private timer = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected async add(): Promise<void> {
    if (this.state() === 'busy') return;
    clearTimeout(this.timer);
    this.state.set('busy');
    this.message.set('');
    try {
      const current = await firstValueFrom(this.products.getForCustomer(this.productId()));
      const stock = (await firstValueFrom(this.inventory.readForProducts([current]))).get(current.id);
      if (
        current.offerType === 'rent' ||
        !isSwitchedOn(current) ||
        availabilityProblem(availabilityWindow(current), todayIso()) ||
        (await this.inCart(current.id)) + 1 > (stock?.saleAvailable ?? 0)
      ) {
        return this.fail('Out of stock');
      }
      const result = await this.actions.run({ type: 'addToCart', label: 'Quick add', productId: current.id, quantity: 1 });
      if (!result.startsWith('Added')) return this.fail(result.startsWith('Log in') ? 'Customers only' : 'Try again');
      this.state.set('done');
      this.message.set(`${this.name()} was added to your cart.`);
      this.timer = window.setTimeout(() => this.state.set('idle'), 4000);
    } catch {
      this.fail('Try again');
    }
  }

  /** Units of this product already in the cart (guest cart, or the signed-in customer's sale cart). */
  private async inCart(productId: string): Promise<number> {
    const { AuthService } = await import('../services/auth');
    const access = await this.injector.get(AuthService).sessionAccess().catch(() => undefined);
    if (access === null) {
      const { GuestCart } = await import('../pages/commerce/guest-cart');
      return this.injector.get(GuestCart).items().find((i) => i.productId === productId)?.quantity ?? 0;
    }
    const uid = access?.user.uid;
    if (!uid) return 0;
    const carts = await firstValueFrom(this.carts.listByCustomer(uid));
    const cart = carts.find((c): c is Cart & { type: 'sale' } => c.type === 'sale');
    return cart?.items.find((i) => i.productId === productId)?.quantity ?? 0;
  }

  private fail(reason: string): void {
    this.state.set('error');
    this.message.set(reason);
    this.timer = window.setTimeout(() => this.state.set('idle'), 3000);
  }
}
