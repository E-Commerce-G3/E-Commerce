import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, Subscription } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Rental } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import {
  BLOCKING_STATUSES,
  RentalRequestError,
  quoteRental,
  rentalDays,
  todayIso,
  validateRentalRequest,
} from '../../../services/rental-rules';
import { RentalProduct, RentalProducts, canRent } from '../rental-products';
import { availabilityLabel, availabilityWindow, isSwitchedOn } from '../../../services/product-availability';
import { InventoryApi } from '../../../services/inventory-api';
import { rentalAvailability, type InventoryBalance } from '../../../services/inventory-stock';
import { RentOrBuyPanel } from './rent-or-buy-panel';
import { AvailabilityTracker } from '../availability-tracker';
import { CurrencyNote, LocaleService } from '../../../shared/i18n/locale';

// Page 11 — Rental Details. Owner: P2 — Ghaith. Task: GHA-03 in tasks/ghaith.md.
// Brief: product name, company, rental price, start and end dates, number of days,
// quantity, cost, delivery fees, security deposit and rental terms.

type LoadState = 'loading' | 'ready' | 'error';
type Field = 'start' | 'end' | 'quantity';

const ERROR_TEXT: Record<RentalRequestError, string> = {
  invalidStartDate: 'Choose a start date.',
  invalidEndDate: 'Choose an end date.',
  startInPast: "The start date can't be in the past.",
  endBeforeStart: 'The end date must be on or after the start date.',
  invalidQuantity: 'Enter a whole number, 1 or more.',
  beforeAvailable: 'This product is not available yet on that date.',
  afterAvailable: 'This product is no longer available on that date.',
};

const shortDate = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

import { Highlight, UiEmptyState, UiHighlights, UiIcon, UiPhotoMosaic, UiReserveCard, UiSkeletonGrid, UiStickyBar } from '../../../shared/ui';

@Component({
  selector: 'app-rental-details',
  imports: [RouterLink, AvailabilityTracker, CurrencyNote, RentOrBuyPanel, UiEmptyState, UiHighlights, UiIcon, UiPhotoMosaic, UiReserveCard, UiSkeletonGrid, UiStickyBar],
  templateUrl: './rental-details.html',
  styleUrl: './rental-details.css',
})
export class RentalDetails {
  /** Redesign v2 (view only): the product's existing facts as highlight rows. */
  protected readonly highlights = computed<Highlight[]>(() => {
    const p = this.product();
    if (!p) return [];
    return [
      { icon: 'tag', title: p.dailyRentalPrice ? this.money(p.dailyRentalPrice) + ' / day' : 'Daily price —', text: p.weeklyRentalPrice ? this.money(p.weeklyRentalPrice) + ' / week' : undefined },
      { icon: 'box', title: `${p.quantity} in stock` },
      { icon: 'shield', title: `Condition: ${p.condition}` },
      { icon: 'truck', title: 'Delivered and collected', text: 'Delivery (15% of the rental) and a refundable deposit are added at checkout.' },
    ];
  });

  /** Redesign v2 (view only): the mobile bar's Reserve button scrolls to the reserve card. */
  protected showReserve(): void {
    document.getElementById('reserve')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private readonly rentalsApi = inject(RentalsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly rentalProducts = inject(RentalProducts);
  private productRequest?: Subscription;
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly today = todayIso();

  protected readonly productId = signal('');
  /** undefined while loading, null when the id is unknown. */
  protected readonly product = signal<RentalProduct | null | undefined>(undefined);
  /** True when the products API could not be reached. */
  protected readonly productError = signal(false);
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly rentalsState = signal<LoadState>('loading');
  protected readonly balance = signal<InventoryBalance | null>(null);

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly quantityText = signal('1');
  private readonly touched = signal<Record<Field, boolean>>({
    start: false,
    end: false,
    quantity: false,
  });
  private readonly submitted = signal(false);

  protected readonly rentable = computed(() => {
    const product = this.product();
    return !!product && canRent(product);
  });

  protected readonly request = computed(() => ({
    startDate: this.startDate(),
    endDate: this.endDate(),
    quantity: this.quantityText().trim() === '' ? NaN : Number(this.quantityText()),
  }));

  private readonly errors = computed(() =>
    validateRentalRequest(this.request(), this.today, availabilityWindow(this.product())),
  );
  /** The product's availability window as text, e.g. "Available from 2026-12-20". */
  protected readonly availabilityText = computed(() => availabilityLabel(availabilityWindow(this.product())));

  private readonly datesValid = computed(() => !this.errors().some((e) => e !== 'invalidQuantity'));

  /** Units free on every day of the chosen dates; null until dates are valid and rentals loaded. */
  protected readonly available = computed(() => {
    const product = this.product();
    if (!product || !this.datesValid() || this.rentalsState() !== 'ready') return null;
    const balance = this.balance();
    return balance && isSwitchedOn(product) ? rentalAvailability(balance, this.request()) : 0;
  });

  protected readonly quote = computed(() => {
    const product = this.product();
    if (!product || !this.rentable() || this.errors().length) return null;
    return quoteRental(product, this.request());
  });

  /** Booking-card values handed to the rent-or-buy advisor (null while invalid). */
  protected readonly advisorQuantity = computed(() => {
    const q = this.request().quantity;
    return Number.isInteger(q) && q >= 1 ? q : null;
  });
  protected readonly advisorDays = computed(() => (this.datesValid() ? rentalDays(this.startDate(), this.endDate()) || null : null));

  protected readonly startError = computed(() =>
    this.fieldError('start', ['invalidStartDate', 'startInPast', 'beforeAvailable']),
  );
  protected readonly endError = computed(() =>
    this.fieldError('end', ['invalidEndDate', 'endBeforeStart', 'afterAvailable']),
  );

  protected readonly quantityError = computed(() => {
    const shown = this.touched().quantity || this.submitted();
    if (!shown) return '';
    if (this.errors().includes('invalidQuantity')) return ERROR_TEXT.invalidQuantity;
    const product = this.product();
    const quantity = this.request().quantity;
    if (product && quantity > product.quantity) return `Only ${product.quantity} in stock.`;
    const available = this.available();
    if (available !== null && quantity > available) {
      return available === 0
        ? 'This product is currently unavailable for rental.'
        : `Only ${available} available for these dates.`;
    }
    return '';
  });

  protected readonly canContinue = computed(() => {
    const product = this.product();
    const available = this.available();
    const quantity = this.request().quantity;
    return (
      !!this.quote() &&
      !!product &&
      available !== null &&
      quantity <= product.quantity &&
      quantity <= available
    );
  });

  /** Availability tracker (2026-12-10): first and last day the product can be rented. */
  protected readonly trackerFrom = computed(() => {
    const from = availabilityWindow(this.product()).from;
    return from && from > this.today ? from : this.today;
  });
  protected readonly trackerUntil = computed(() => availabilityWindow(this.product()).until);
  protected readonly trackerQuantity = computed(() => {
    const quantity = this.request().quantity;
    return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 1;
  });

  /** A day picked in the tracker: the start date first, then the end date. */
  protected pickDay(date: string): void {
    const start = this.startDate();
    if (!start || this.endDate() || date < start) {
      this.startDate.set(date);
      this.endDate.set('');
      this.touch('start');
    } else {
      this.endDate.set(date);
      this.touch('end');
    }
  }

  /** Periods already holding stock (approved or delivered), from today on. */
  protected readonly bookedPeriods = computed(() =>
    this.rentals()
      .filter((r) => BLOCKING_STATUSES.includes(r.status) && r.endDate >= this.today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate)),
  );

  protected readonly hint = computed(() => {
    if (this.rentalsState() === 'loading') return 'Checking availability…';
    if (!this.startDate() || !this.endDate()) return 'Pick your dates to see the total.';
    return '';
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => this.load(params.get('productId') ?? ''));
  }

  protected loadRentals(): void {
    const product = this.product();
    if (!product) return;
    this.rentalsState.set('loading');
    this.balance.set(null);
    forkJoin({
      rentals: this.rentalsApi.listByProduct(product.id),
      balances: this.inventory.readForProducts([product]),
    }).subscribe({
      next: ({ rentals, balances }) => {
        if (this.product() !== product) return;
        this.rentals.set(rentals);
        this.balance.set(balances.get(product.id) ?? null);
        this.rentalsState.set('ready');
      },
      error: () => {
        if (this.product() === product) this.rentalsState.set('error');
      },
    });
  }

  protected setField(field: Field, value: string): void {
    if (field === 'start') this.startDate.set(value);
    if (field === 'end') this.endDate.set(value);
    if (field === 'quantity') this.quantityText.set(value);
  }

  protected touch(field: Field): void {
    this.touched.update((t) => ({ ...t, [field]: true }));
  }

  protected continueToCheckout(): void {
    this.submitted.set(true);
    if (!this.canContinue()) {
      // Move focus to the first field with an error so the message is seen and read out.
      afterNextRender(
        () => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        {
          injector: this.injector,
        },
      );
      return;
    }
    this.router.navigate(['/rentals/checkout'], {
      queryParams: {
        productId: this.productId(),
        startDate: this.startDate(),
        endDate: this.endDate(),
        quantity: this.request().quantity,
      },
    });
  }

  private readonly locale = inject(LocaleService);
  /** JOD amount in the display currency chosen in the header (payments stay in JOD). */
  protected money(value: number): string {
    return this.locale.format(value);
  }

  protected dateLabel(iso: string): string {
    return shortDate.format(new Date(`${iso}T00:00:00Z`));
  }

  protected reload(): void {
    this.load(this.productId());
  }

  private load(productId: string): void {
    this.productId.set(productId);
    this.product.set(undefined);
    this.productError.set(false);
    this.submitted.set(false);
    this.touched.set({ start: false, end: false, quantity: false });
    this.productRequest?.unsubscribe();
    this.productRequest = this.rentalProducts.get(productId).subscribe({
      next: (product) => {
        this.product.set(product);
        if (product) this.loadRentals();
      },
      error: () => this.productError.set(true),
    });
  }

  private fieldError(field: Field, codes: RentalRequestError[]): string {
    if (!this.touched()[field] && !this.submitted()) return '';
    const code = this.errors().find((e) => codes.includes(e));
    return code ? ERROR_TEXT[code] : '';
  }
}
