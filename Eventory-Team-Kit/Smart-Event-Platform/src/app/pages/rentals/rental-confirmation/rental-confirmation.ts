import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyNote, LocaleService } from '../../../shared/i18n/locale';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { RentalCustomers } from '../rental-customer';
import { Rental } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import { rentalDays } from '../../../services/rental-rules';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { RentalProduct, RentalProducts } from '../rental-products';
import { RentalCompanies, RentalCompany, nameOf } from '../rental-companies';

// Page 13 — Rental Confirmation. Owner: P2 — Ghaith. Task: GHA-05 in tasks/ghaith.md.
// Brief: rental order number, company, equipment, rental period, cost and order status.
// The rental and its product are real (Rental API, Saif's Products API); the company name comes
// from Amani's `companies` (rental-companies.ts, with a stand-in for the old test ids).
// Owner check (only the customer who made it may see it) needs Abdallah's auth service.

type LoadState = 'loading' | 'ready' | 'notFound' | 'error';

const NEXT_STEP: Record<string, string> = {
  pending:
    'The company reviews your request and approves or rejects it. Nothing is charged until then.',
  approved: 'The company approved your request. They will contact you about delivery.',
  rejected: 'The company could not accept this request. Try other dates or another company.',
  delivered: 'The equipment is with you. Return it by the end date.',
  returned: 'The equipment was returned. Your deposit is refunded after the company checks it.',
  returnedEarly: 'The equipment was returned early. You pay only for the days you used.',
  cancelled: 'This rental was cancelled.',
};

const longDate = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

import { UiEmptyState, UiIcon, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-rental-confirmation',
  imports: [RouterLink, StatusBadge, CurrencyNote, UiEmptyState, UiIcon, UiSkeletonGrid],
  templateUrl: './rental-confirmation.html',
  styleUrl: './rental-confirmation.css',
})
export class RentalConfirmation {
  private readonly customers = inject(RentalCustomers);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);

  private readonly id = signal('');
  protected readonly state = signal<LoadState>('loading');
  protected readonly rental = signal<Rental | null>(null);

  /** Null while unknown or when the Products API can't be reached; names then fall back to ids. */
  protected readonly product = signal<RentalProduct | null>(null);
  private readonly companies = toSignal(inject(RentalCompanies).byId(), {
    initialValue: {} as Record<string, RentalCompany>,
  });
  protected readonly companyName = computed(() => {
    const rental = this.rental();
    return rental ? nameOf(this.companies(), rental.companyId) : '';
  });

  protected readonly days = computed(() => {
    const rental = this.rental();
    return rental ? rentalDays(rental.startDate, rental.endDate) : 0;
  });

  protected readonly nextStep = computed(() => {
    const rental = this.rental();
    return rental?.payment && rental.status === 'pending' ? 'Mock payment recorded. The company will review your rental.'
      : NEXT_STEP[rental?.status ?? ''] ?? '';
  });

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
        map(({ rental, uid }) => rental && uid && rental.customerId === uid ? rental : null),
        switchMap((rental) =>
          rental
            ? this.rentalProducts.get(rental.productId).pipe(
                catchError(() => of(null)),
                map((product) => ({ rental, product })),
              )
            : of({ rental, product: null }),
        ),
      )
      .subscribe({
        next: ({ rental, product }) => {
          this.product.set(product);
          this.rental.set(rental);
          this.state.set(rental ? 'ready' : 'notFound');
        },
        error: () => this.state.set('error'),
      });
  }

  private readonly locale = inject(LocaleService);
  /** JOD amount in the display currency chosen in the header (payments stay in JOD). */
  protected money(value: number): string {
    return this.locale.format(value);
  }

  protected dateLabel(iso: string): string {
    return longDate.format(new Date(`${iso}T00:00:00Z`));
  }
}
