import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyNote, LocaleService } from '../../../shared/i18n/locale';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, from, of, switchMap } from 'rxjs';
import { Rental } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import { todayIso } from '../../../services/rental-rules';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { ACTIVE_STATUSES, isOverdue, shortDateLabel } from '../rental-format';
import { RentalProduct, RentalProducts } from '../rental-products';
import { RentalCustomers } from '../rental-customer';

// Page 14 — My Rentals. Owner: P2 — Ghaith. Task: GHA-06 in tasks/ghaith.md.
// Brief: all rental transactions, pickup and return dates, order and return status, past history.
// Lists the signed-in customer's rentals: the same Firebase uid Checkout saves as `customerId`
// (Abdallah's AuthService). Product names come from Saif's Products API.

type LoadState = 'loading' | 'ready' | 'error';
type Tab = 'current' | 'past';

interface RentalRow {
  rental: Rental;
  name: string;
  /** The renting company's name, from the product record ('' when unknown). */
  seller: string;
  overdue: boolean;
  /** Return column: "Due Dec 22", "Returned Nov 13", "Overdue since Dec 22" or "—". */
  returnText: string;
}

import { UiEmptyState, UiPageHeader, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-my-rentals',
  imports: [RouterLink, StatusBadge, CurrencyNote, UiEmptyState, UiPageHeader, UiSkeletonGrid],
  templateUrl: './my-rentals.html',
  styleUrls: ['../../account/account.css', './my-rentals.css'],
})
export class MyRentals {
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly customers = inject(RentalCustomers);
  private readonly today = todayIso();

  protected readonly state = signal<LoadState>('loading');
  protected readonly tab = signal<Tab>('current');
  private readonly rentals = signal<Rental[]>([]);
  /** Empty when the Products API can't be reached; names then fall back to ids. */
  private readonly products = signal<Record<string, RentalProduct>>({});

  private readonly rows = computed<RentalRow[]>(() =>
    this.rentals().map((rental) => ({
      rental,
      name: this.products()[rental.productId]?.name ?? 'Product unavailable',
      seller: sellerName(this.products()[rental.productId]?.companyName, rental.companyId),
      overdue: isOverdue(rental, this.today),
      returnText: this.returnText(rental),
    })),
  );

  protected readonly current = computed(() =>
    this.rows()
      .filter((row) => ACTIVE_STATUSES.includes(row.rental.status))
      .sort((a, b) => a.rental.startDate.localeCompare(b.rental.startDate)),
  );

  protected readonly past = computed(() =>
    this.rows()
      .filter((row) => !ACTIVE_STATUSES.includes(row.rental.status))
      .sort((a, b) => b.rental.endDate.localeCompare(a.rental.endDate)),
  );

  protected readonly shown = computed(() =>
    this.tab() === 'current' ? this.current() : this.past(),
  );

  private readonly locale = inject(LocaleService);
  /** JOD amount in the display currency chosen in the header (payments stay in JOD). */
  protected readonly money = (value: number): string => this.locale.format(value);
  protected readonly dateLabel = shortDateLabel;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      // No uid means no session: the customerGuard normally sends guests to /login first.
      rentals: from(this.customers.currentUid()).pipe(
        switchMap((uid) => (uid ? this.rentalsApi.listByCustomer(uid) : of([]))),
      ),
      products: this.rentalProducts.byId().pipe(catchError(() => of({}))),
    }).subscribe({
      next: ({ rentals, products }) => {
        this.products.set(products);
        this.rentals.set(rentals);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  /** Arrow keys move between the two tabs (WAI-ARIA tabs pattern). */
  protected onTabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next: Tab = this.tab() === 'current' ? 'past' : 'current';
    this.tab.set(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  private returnText(rental: Rental): string {
    if (rental.returnDate) return `Returned ${shortDateLabel(rental.returnDate)}`;
    if (isOverdue(rental, this.today)) return `Overdue since ${shortDateLabel(rental.endDate)}`;
    if (rental.status === 'rejected' || rental.status === 'cancelled') return '—';
    return `Due ${shortDateLabel(rental.endDate)}`;
  }
}

/** The company name, or '' when only the id-based fallback ("Company 12") is known: no raw ids on screen. */
function sellerName(name: string | undefined, companyId: string): string {
  return name && name !== `Company ${companyId}` ? name : '';
}
