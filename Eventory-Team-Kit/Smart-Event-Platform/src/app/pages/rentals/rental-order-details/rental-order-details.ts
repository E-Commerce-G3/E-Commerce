import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyNote, LocaleService } from '../../../shared/i18n/locale';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { Rental } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import { rentalDays, todayIso } from '../../../services/rental-rules';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { NEXT_STEP, isOverdue, longDateLabel } from '../rental-format';
import { RentalProduct, RentalProducts } from '../rental-products';
import { RentalCustomers } from '../rental-customer';
import { RentalCompanies, RentalCompany } from '../rental-companies';

// Page 15 — Rental Order Details. Owner: P2 — Ghaith. Task: GHA-07 in tasks/ghaith.md.
// Brief: company details, equipment, time period, payment, delivery and return information.
// Shows only the signed-in customer's own rentals (Firebase uid from Abdallah's AuthService). The product comes from Saif's Products API; company details from Amani's
// `companies` (rental-companies.ts, with a stand-in for the old test ids).

type LoadState = 'loading' | 'ready' | 'notFound' | 'error';

import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-rental-order-details',
  imports: [RouterLink, StatusBadge, CurrencyNote, UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid],
  templateUrl: './rental-order-details.html',
  styleUrl: './rental-order-details.css',
})
export class RentalOrderDetails {
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly customers = inject(RentalCustomers);
  private readonly today = todayIso();

  private readonly id = signal('');
  protected readonly state = signal<LoadState>('loading');
  protected readonly rental = signal<Rental | null>(null);

  /** Null while unknown or when the Products API can't be reached. */
  protected readonly product = signal<RentalProduct | null>(null);
  private readonly companies = toSignal(inject(RentalCompanies).byId(), {
    initialValue: {} as Record<string, RentalCompany>,
  });
  protected readonly company = computed(
    () => this.companies()[this.rental()?.companyId ?? ''] ?? null,
  );

  protected readonly plannedDays = computed(() => {
    const r = this.rental();
    return r ? rentalDays(r.startDate, r.endDate) : 0;
  });

  /** Days actually used when returned early; null otherwise. */
  protected readonly usedDays = computed(() => {
    const r = this.rental();
    return r?.status === 'returnedEarly' && r.returnDate
      ? rentalDays(r.startDate, r.returnDate)
      : null;
  });

  protected readonly overdue = computed(() => {
    const r = this.rental();
    return !!r && isOverdue(r, this.today);
  });

  protected readonly nextStep = computed(() => NEXT_STEP[this.rental()?.status ?? ''] ?? '');

  /** Mock payment wording: nothing is charged before approval; the deposit comes back after return. */
  protected readonly paymentNote = computed(() => {
    switch (this.rental()?.status) {
      case 'pending':
        return 'Not charged yet. You pay after the company approves.';
      case 'rejected':
      case 'cancelled':
        return 'Nothing is charged for this rental.';
      case 'returned':
      case 'returnedEarly':
        return 'The deposit is refunded after the company checks the equipment.';
      default:
        return 'Mock payment: no real card is charged in this project.';
    }
  });

  private readonly locale = inject(LocaleService);
  /** JOD amount in the display currency chosen in the header (payments stay in JOD). */
  protected readonly money = (value: number): string => this.locale.format(value);
  protected readonly dateLabel = longDateLabel;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.id.set(params.get('id') ?? '');
        this.load();
      });
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({ rental: this.rentalsApi.getById(this.id()), uid: from(this.customers.currentUid()) })
      .pipe(
        // Another customer's rental is treated as not found, so ids can't be browsed.
        map(({ rental, uid }) => (rental && uid && rental.customerId === uid ? rental : null)),
        switchMap((own) =>
          own
            ? this.rentalProducts.get(own.productId).pipe(
                catchError(() => of(null)),
                map((product) => ({ own, product })),
              )
            : of({ own, product: null }),
        ),
      )
      .subscribe({
        next: ({ own, product }) => {
          this.product.set(product);
          this.rental.set(own);
          this.state.set(own ? 'ready' : 'notFound');
        },
        error: () => this.state.set('error'),
      });
  }
}
