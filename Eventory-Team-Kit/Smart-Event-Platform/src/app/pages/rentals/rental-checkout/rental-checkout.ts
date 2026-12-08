import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NewRental } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import {
  RentalRequest,
  availableQuantity,
  quoteRental,
  todayIso,
  validateRentalRequest,
} from '../../../services/rental-rules';
import { RentalProduct, RentalProducts, canRent } from '../rental-products';
import { RentalCustomer, RentalCustomers } from '../rental-customer';
import { CustomerEvent, RentalEvents } from '../rental-events';

// Page 12 — Rental Checkout. Owner: P2 — Ghaith. Task: GHA-04 in tasks/ghaith.md.
// Brief: review equipment, quantities, duration, prices, extra fees, total cost, customer
// details and delivery address, and confirm the order.
//
// Open team decisions (reported, not invented):
//  - Payment: rental payment may go through Ahmad's Payment page (32). Until decided, Confirm
//    sends the request as `pending` with no payment step.
//  - Delivery address: `rentals` has no address field, so the chosen address is not saved yet.
//    Saved addresses (Amani, page 39) are optional here: with none, the company arranges delivery.
// The route's customerGuard (Abdallah) lets only signed-in customers in; `customerId` is their uid.
// Optional event link: the customer's events from Abdallah's API; `eventId` is saved only when one
// is picked, so his Event Details can list the rental (RentalsApi.listByEvent). If his API fails,
// the choice is just not shown.

type SubmitError = '' | 'address' | 'conflict' | 'failed';

const jod = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
const longDate = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

@Component({
  selector: 'app-rental-checkout',
  imports: [RouterLink],
  templateUrl: './rental-checkout.html',
  styleUrl: './rental-checkout.css',
})
export class RentalCheckout {
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly router = inject(Router);

  private readonly customers = inject(RentalCustomers);
  /** undefined while loading, null when nobody is signed in. */
  protected readonly customer = signal<RentalCustomer | null | undefined>(undefined);
  protected readonly customerError = signal(false);

  protected readonly productId = signal('');
  protected readonly product = signal<RentalProduct | null>(null);
  protected readonly productState = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly request = signal<RentalRequest>({ startDate: '', endDate: '', quantity: NaN });

  protected readonly addressId = signal('');
  private readonly rentalEvents = inject(RentalEvents);
  protected readonly events = signal<CustomerEvent[]>([]);
  protected readonly eventId = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<SubmitError>('');
  /** Units still free when the last confirm found a conflict. */
  protected readonly freeNow = signal(0);

  /** False when the link is missing values, has bad dates/quantity, or the product can't be rented. */
  protected readonly valid = computed(() => {
    const product = this.product();
    const request = this.request();
    return (
      !!product &&
      canRent(product) &&
      validateRentalRequest(request, todayIso()).length === 0 &&
      request.quantity <= product.quantity
    );
  });

  protected readonly quote = computed(() =>
    this.valid() ? quoteRental(this.product()!, this.request()) : null,
  );

  protected readonly selectedAddress = computed(
    () => this.customer()?.addresses.find((a) => a.id === this.addressId()) ?? null,
  );

  protected readonly backToDetails = computed(() => ['/rentals/details', this.productId()]);

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(
        tap((params) => {
          this.productState.set('loading');
          this.product.set(null);
          this.productId.set(params.get('productId') ?? '');
        }),
        switchMap((params) =>
          this.rentalProducts.get(this.productId()).pipe(
            map((product) => ({ params, product, failed: false })),
            catchError(() => of({ params, product: null, failed: true })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ params, product, failed }) => {
        const quantity = params.get('quantity') ?? '';
        this.product.set(product);
        this.productState.set(failed ? 'error' : 'ready');
        this.request.set({
          startDate: params.get('startDate') ?? '',
          endDate: params.get('endDate') ?? '',
          quantity: /^\d+$/.test(quantity) ? Number(quantity) : NaN,
        });
        this.submitError.set('');
      });
    this.loadCustomer();
  }

  protected loadCustomer(): void {
    this.customer.set(undefined);
    this.customerError.set(false);
    this.customers.current().then(
      (customer) => {
        this.customer.set(customer);
        if (customer?.addresses.length === 1) this.addressId.set(customer.addresses[0].id);
        if (customer) this.loadEvents(customer.firebaseUid);
      },
      () => this.customerError.set(true),
    );
  }

  private loadEvents(customerId: string): void {
    this.rentalEvents
      .forCustomer(customerId)
      .pipe(catchError(() => of([])))
      .subscribe((events) => this.events.set(events));
  }

  protected chooseAddress(id: string): void {
    this.addressId.set(id);
    if (this.submitError() === 'address') this.submitError.set('');
  }

  /**
   * Re-checks availability with fresh data, then creates exactly one `rentals` record.
   * MockAPI has no locking: two customers confirming at the same moment can still both pass.
   */
  protected confirm(): void {
    if (this.submitting()) return;
    const product = this.product();
    const quote = this.quote();
    const customer = this.customer();
    if (!product || !quote || !customer) return;
    if (customer.addresses.length && !this.selectedAddress()) {
      this.submitError.set('address');
      document.getElementById('address-group')?.focus();
      return;
    }

    const request = this.request();
    this.submitting.set(true);
    this.submitError.set('');

    this.rentalsApi.listByProduct(product.id).subscribe({
      next: (rentals) => {
        const free = availableQuantity(
          product.quantity,
          rentals,
          request.startDate,
          request.endDate,
        );
        if (free < request.quantity) {
          this.freeNow.set(free);
          this.submitError.set('conflict');
          this.submitting.set(false);
          return;
        }
        const rental: NewRental = {
          customerId: customer.firebaseUid,
          companyId: product.companyId,
          productId: product.id,
          quantity: request.quantity,
          startDate: request.startDate,
          endDate: request.endDate,
          totalPrice: quote.totalPrice,
          deposit: quote.deposit,
          status: 'pending',
        };
        // Only an event from the customer's own list is saved.
        const eventId = this.eventId();
        if (eventId && this.events().some((e) => e.id === eventId)) rental.eventId = eventId;
        this.rentalsApi.create(rental).subscribe({
          next: (created) =>
            this.router.navigate(['/rentals/confirmation', created.id], { replaceUrl: true }),
          error: () => this.fail(),
        });
      },
      error: () => this.fail(),
    });
  }

  protected money(value: number): string {
    return `${jod.format(value)} JOD`;
  }

  protected dateLabel(iso: string): string {
    return longDate.format(new Date(`${iso}T00:00:00Z`));
  }

  private fail(): void {
    this.submitError.set('failed');
    this.submitting.set(false);
  }
}
