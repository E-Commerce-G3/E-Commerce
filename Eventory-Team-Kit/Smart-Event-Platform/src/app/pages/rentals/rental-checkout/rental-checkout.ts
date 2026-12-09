import { FormBuilder } from '@angular/forms';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, filter, firstValueFrom, map, of, switchMap, tap } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { createDeliveryAddressForm, DeliveryAddressFields } from '../../../shared/delivery-address-fields';
import { deliveryAddressLine, openDelivery, readDeliveryAddress } from '../../../models/delivery';
import { DeliveryPartners } from '../../../services/delivery-partners';
import { NewRental, Rental } from '../../../models/rental';
import { CurrencyNote, LocaleService } from '../../../shared/i18n/locale';
import { UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid, UiStickyBar } from '../../../shared/ui';
import { AdvancedStore } from '../../ai/b/advanced/advanced-store';
import type { Contract } from '../../ai/b/advanced/advanced-models';
import { contractFromRental } from '../../ai/b/advanced/contract-drafts';
import { RentalsApi } from '../../../services/rentals-api';
import { CartsApi } from '../../../services/carts-api';
import {
  RentalRequest,
  quoteRental,
  todayIso,
  validateRentalRequest,
} from '../../../services/rental-rules';
import { RentalProduct, RentalProducts, canRent } from '../rental-products';
import { availabilityWindow } from '../../../services/product-availability';
import { RentalCustomer, RentalCustomers } from '../rental-customer';
import { CustomerEvent, RentalEvents } from '../rental-events';
import { InventoryApi } from '../../../services/inventory-api';

// Page 12 — Rental Checkout. Owner: P2 — Ghaith. Task: GHA-04 in tasks/ghaith.md.
// Brief: review equipment, quantities, duration, prices, extra fees, total cost, customer
// details and delivery address, and confirm the order.
//
// The route's customerGuard (Abdallah) lets only signed-in customers in; `customerId` is their uid.
// Optional event link: the customer's events from Abdallah's API; `eventId` is saved only when one
// is picked, so his Event Details can list the rental (RentalsApi.listByEvent). If his API fails,
// the choice is just not shown.
// Cart handoff (Ahmad's Shopping Cart, AHM-02): `?cartId=` of a `type: 'rent'` cart is turned into
// this page's product, dates and quantity (one product per rental; a cart with several items is
// checked out one item at a time). After the rental is created, that item leaves the cart.

type SubmitError = '' | 'address' | 'terms' | 'conflict' | 'failed';

const longDate = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

@Component({
  selector: 'app-rental-checkout',
  imports: [RouterLink, DeliveryAddressFields, CurrencyNote, UiEmptyState, UiIcon, UiPhoto, UiSkeletonGrid, UiStickyBar],
  templateUrl: './rental-checkout.html',
  styleUrl: './rental-checkout.css',
})
export class RentalCheckout {
  protected readonly delivery = createDeliveryAddressForm(inject(FormBuilder));
  private readonly partners = inject(DeliveryPartners);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly router = inject(Router);
  private readonly cartsApi = inject(CartsApi);
  /** The rent cart this checkout came from, if any. */
  private cartId = '';

  private readonly customers = inject(RentalCustomers);
  /** undefined while loading, null when nobody is signed in. */
  protected readonly customer = signal<RentalCustomer | null | undefined>(undefined);
  protected readonly customerError = signal(false);

  protected readonly productId = signal('');
  protected readonly product = signal<RentalProduct | null>(null);
  protected readonly productState = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly request = signal<RentalRequest>({ startDate: '', endDate: '', quantity: NaN });

  protected readonly addressId = signal('manual');
  private readonly rentalEvents = inject(RentalEvents);
  protected readonly events = signal<CustomerEvent[]>([]);
  protected readonly eventId = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<SubmitError>('');
  protected readonly availabilityError = signal('');

  /** False when the link is missing values, has bad dates/quantity, or the product can't be rented. */
  protected readonly valid = computed(() => {
    const product = this.product();
    const request = this.request();
    return (
      !!product &&
      canRent(product) &&
      validateRentalRequest(request, todayIso(), availabilityWindow(product)).length === 0 &&
      request.quantity <= product.quantity
    );
  });

  protected readonly quote = computed(() =>
    this.valid() ? quoteRental(this.product()!, this.request()) : null,
  );

  // Brief 24 · Digital contracts & rental deposits, inline: the customer reviews the deposit and the
  // standard contract terms and accepts them here. After the rental is created, a draft contract
  // linked to it is saved for the company to sign (/company/contracts).
  private readonly contractStore = inject(AdvancedStore);
  protected readonly termsAccepted = signal(false);
  protected readonly termsOpen = signal(false);
  protected readonly contractPreview = computed(() => {
    const product = this.product();
    const quote = this.quote();
    if (!product || !quote) return null;
    const r = this.request();
    return contractFromRental(this.draftRental('', product.companyId, product.id, quote.totalPrice, quote.deposit, r), product.name);
  });

  protected readonly backToDetails = computed(() => ['/rentals/details', this.productId()]);

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(
        // A cart link without a product: read the cart and reopen this page with its first item.
        switchMap((params) => {
          this.cartId = params.get('cartId') ?? '';
          if (!this.cartId || params.get('productId')) return of(params);
          void this.openFromCart(this.cartId);
          return EMPTY;
        }),
        filter(Boolean),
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
        if (customer?.addresses.length) this.chooseAddress('0');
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
    const saved = this.customer()?.addresses[Number(id)];
    this.delivery.reset({ city: saved?.city ?? '', street: saved?.line1 ?? '', instructions: saved?.line2 ?? '' });
    if (this.submitError() === 'address') this.submitError.set('');
  }

  /**
   * Re-checks availability with fresh data, then creates exactly one `rentals` record.
   * MockAPI has no locking: two customers confirming at the same moment can still both pass.
   */
  protected async confirm(): Promise<void> {
    if (this.submitting()) return;
    const product = this.product();
    const quote = this.quote();
    const customer = this.customer();
    if (!product || !quote || !customer) return;
    const address = readDeliveryAddress(this.delivery.getRawValue());
    if (this.delivery.invalid || !address) {
      this.delivery.markAllAsTouched();
      this.submitError.set('address');
      return;
    }
    if (!this.termsAccepted()) {
      this.submitError.set('terms');
      document.getElementById('contract-accept')?.focus();
      return;
    }

    const request = this.request();
    this.submitting.set(true);
    this.submitError.set('');

    const eventId = this.eventId();
    const providerId = product.deliveryProviderId?.trim() ?? '';
    const attemptKey = ['eventory.rental-payment', customer.firebaseUid, product.id, request.startDate, request.endDate, request.quantity].join('.');
    const existingRef = sessionStorage.getItem(attemptKey);
    const checkoutRef = existingRef ?? crypto.randomUUID();
    const rental: NewRental = {
      customerId: customer.firebaseUid,
      companyId: product.companyId,
      productId: product.id,
      ...request,
      totalPrice: quote.totalPrice,
      deposit: quote.deposit,
      status: 'pending',
      checkoutRef,
      productName: product.name,
      payment: { method: 'mockCard' },
      deliveryAddress: deliveryAddressLine(address),
      delivery: openDelivery(providerId, address, quote.rentalCost, quote.deliveryFee,
        { fullName: customer.name, email: customer.email, phone: customer.phone }),
      rentalRates: { dailyRentalPrice: product.dailyRentalPrice, weeklyRentalPrice: product.weeklyRentalPrice },
      ...(eventId && this.events().some((event) => event.id === eventId) ? { eventId } : {}),
    };
    try {
      const signedIn = await this.customers.current();
      if (signedIn?.firebaseUid !== customer.firebaseUid) throw new Error('Your account changed. Sign in to continue.');
      if (existingRef) {
        const saved = (await firstValueFrom(this.rentalsApi.listByCustomer(customer.firebaseUid)))
          .filter(record => record.checkoutRef === existingRef);
        if (saved.length > 1) throw new Error('This rental payment needs review.');
        if (saved[0]) {
          await this.finish(saved[0].id, product.id, attemptKey);
          return;
        }
      }
      const [currentProduct, partners] = await Promise.all([
        firstValueFrom(this.rentalProducts.get(product.id)), this.partners.approved(product.companyId),
      ]);
      if (!providerId || !currentProduct || currentProduct.companyId !== product.companyId
        || !partners.some(partner => partner.id === providerId) || currentProduct.deliveryProviderId !== providerId) {
        this.availabilityError.set('Delivery is unavailable until the seller assigns an approved partner.');
        this.submitError.set('conflict');
        this.product.set(currentProduct);
        return;
      }
      if (currentProduct.dailyRentalPrice !== product.dailyRentalPrice
        || currentProduct.weeklyRentalPrice !== product.weeklyRentalPrice || !canRent(currentProduct)) {
        this.product.set(currentProduct);
        this.availabilityError.set('The rental price changed. Review the updated amount before confirming.');
        this.submitError.set('conflict');
        return;
      }
      const availability = await this.inventory.validateRental(rental);
      if (!availability.approved) {
        this.availabilityError.set(availability.issues.join(' '));
        this.submitError.set('conflict');
        return;
      }
      sessionStorage.setItem(attemptKey, checkoutRef);
      const created = await firstValueFrom(this.rentalsApi.create(rental));
      if (created.checkoutRef !== checkoutRef || created.delivery?.providerId !== providerId) {
        throw new Error('The rental response could not be verified.');
      }
      await this.saveContract(created, product.name);
      await this.finish(created.id, product.id, attemptKey);
    } catch {
      this.submitError.set('failed');
    } finally {
      this.submitting.set(false);
    }
  }

  private async finish(id: string, productId: string, attemptKey: string): Promise<void> {
    await this.removeFromCart(productId);
    if (await this.router.navigate(['/rentals/confirmation', id], { replaceUrl: true })) sessionStorage.removeItem(attemptKey);
  }

  private readonly locale = inject(LocaleService);
  /** JOD amount in the display currency chosen in the header (payments stay in JOD). */
  protected money(value: number): string {
    return this.locale.format(value);
  }

  protected dateLabel(iso: string): string {
    return longDate.format(new Date(`${iso}T00:00:00Z`));
  }

  /** The last day of free cancellation (7 days before the start), or null once that day has passed. */
  protected freeCancelUntil(startIso: string): string | null {
    const date = new Date(`${startIso}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 7);
    const day = date.toISOString().slice(0, 10);
    return day >= todayIso() ? day : null;
  }

  /** Opens this page for the first item of a `type: 'rent'` cart; back to the cart if unusable. */
  private async openFromCart(cartId: string): Promise<void> {
    const cart = await firstValueFrom(this.cartsApi.getById(cartId)).catch(() => null);
    const uid = await this.customers.currentUid();
    const item = cart?.customerId === uid && cart?.type === 'rent' && cart.rentalDates ? cart.items[0] : undefined;
    if (!cart || !item || !cart.rentalDates) {
      await this.router.navigate(['/cart'], { replaceUrl: true });
      return;
    }
    await this.router.navigate(['/rentals/checkout'], {
      replaceUrl: true,
      queryParams: {
        productId: item.productId,
        startDate: cart.rentalDates.startDate,
        endDate: cart.rentalDates.endDate,
        quantity: item.quantity,
        cartId,
      },
    });
  }

  /** Takes the rented product out of the cart it came from. The rental exists either way. */
  private async removeFromCart(productId: string): Promise<void> {
    if (!this.cartId) return;
    try {
      const cart = await firstValueFrom(this.cartsApi.getById(this.cartId));
      if (cart.type !== 'rent' || cart.customerId !== this.customer()?.firebaseUid) return;
      const items = cart.items.filter((item) => item.productId !== productId);
      if (items.length === cart.items.length) return;
      await firstValueFrom(
        items.length
          ? this.cartsApi.update(cart.id, { type: 'rent', rentalDates: cart.rentalDates, items })
          : this.cartsApi.delete(cart.id),
      );
    } catch {
      // The cart keeps the item; the customer can remove it there.
    }
  }

  protected setTermsAccepted(value: boolean): void {
    this.termsAccepted.set(value);
    if (value && this.submitError() === 'terms') this.submitError.set('');
  }

  private draftRental(id: string, companyId: string, productId: string, totalPrice: number, deposit: number,
    r: { startDate: string; endDate: string; quantity: number }): Rental {
    return { id, customerId: this.customer()?.firebaseUid ?? '', companyId, productId, quantity: r.quantity,
      startDate: r.startDate, endDate: r.endDate, totalPrice, deposit, status: 'pending' };
  }

  /** Saves the draft contract for the new rental. The rental exists either way. */
  private async saveContract(rental: Rental, productName: string): Promise<void> {
    try {
      await firstValueFrom(this.contractStore.create<Contract>('contracts', contractFromRental(rental, productName)));
    } catch {
      // The company can still draft the contract from /company/contracts.
    }
  }
}
