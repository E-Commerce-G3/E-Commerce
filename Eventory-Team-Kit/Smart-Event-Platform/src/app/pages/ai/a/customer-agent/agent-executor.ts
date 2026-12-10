// AI customer agent (Agent B): runs a proposal after the customer presses Confirm.
// Everything is checked again against fresh data with the owners' rules, then written through the
// owners' own services under the customer's sign-in:
//   book → BookingsApi.create (it also re-checks the slot) · create_event → EventsApi.create
//   cancel_booking → BookingsApi.updateStatus · buy → AiActions (the cart, as Product Details does)
//   rent → Rental Checkout, which takes the address and the payment (the agent never pays).
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../../services/auth';
import { BOOKING_CATALOG, BookingCatalog } from '../../../../services/booking-catalog';
import { BookingsApi } from '../../../../services/bookings-api';
import { EventsApi } from '../../../../services/events-api';
import { InventoryApi } from '../../../../services/inventory-api';
import { ProductCatalog, type CatalogProduct } from '../../../../services/product-catalog';
import { CommerceCatalog } from '../../../commerce/commerce-catalog';
import { AiActions } from '../../../../shared/ai/ai-actions';
import {
  bookingPrice, checkBooking, checkEvent, checkPurchase, checkRental, jod, productOpen, purchaseQuote, rentalQuote, todayInAmman,
  type AgentProposal, type CheckResult,
} from './agent-rules';

export type AgentOutcome =
  | { status: 'done'; message: string; links: { label: string; url: string }[] }
  /** The price moved since the proposal: show the new total and ask again. */
  | { status: 'changed'; message: string; total: number }
  | { status: 'login'; message: string }
  | { status: 'failed'; message: string };

const failed = (message: string): AgentOutcome => ({ status: 'failed', message });
const problemText = (c: CheckResult) => [...c.problems.map((p) => p.message), ...c.missing.map((m) => m.question)].join(' ');
const sameMoney = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 0.0005;

@Injectable({ providedIn: 'root' })
export class CustomerAgentExecutor {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(BookingCatalog);
  private readonly bookings = inject(BookingsApi);
  private readonly events = inject(EventsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly products = inject(ProductCatalog);
  private readonly commerce = inject(CommerceCatalog);
  private readonly cart = inject(AiActions);
  private readonly router = inject(Router);

  async run(proposal: AgentProposal): Promise<AgentOutcome> {
    try {
      const f = proposal.plan.fields;
      // Guests may fill a guest cart (guest checkout); everything else needs a customer account.
      let uid = '';
      if (proposal.action !== 'buy') {
        const who = await this.customer();
        if (typeof who !== 'string') return who;
        uid = who;
      }
      const today = todayInAmman();
      switch (proposal.action) {
        case 'book': {
          if (!f.kind || !f.itemId) return failed('Choose what to book first.');
          const item = await this.catalog.item(BOOKING_CATALOG[f.kind], f.itemId);
          if (!item) return failed('This listing is no longer available.');
          const check = checkBooking(f.kind, item, f, today);
          if (check.problems.length || check.missing.length) return failed(problemText(check));
          let packagePrice: number | null = null;
          if (f.packageId) {
            const pkg = (await this.catalog.packages(item.companyId)).find((p) => p.id === f.packageId);
            if (f.kind !== 'service' || !pkg) return failed('The selected package is no longer available.');
            packagePrice = pkg.price ?? Number.NaN;
          }
          if (f.eventId && !(await this.events.findForCustomer(f.eventId, uid))) return failed('Choose an event that belongs to your account.');
          const price = bookingPrice(f.kind, item, f.guests!, packagePrice);
          if (!Number.isFinite(price) || price < 0) return failed('This listing does not have a valid price yet.');
          if (!sameMoney(proposal.total, price)) return this.changed(price);
          const saved = await this.bookings.create({
            customerId: uid, providerId: item.companyId, itemId: item.id, bookingType: f.kind,
            date: f.date!, time: f.time!, guests: f.guests!, packageId: f.packageId, eventId: f.eventId, price, status: 'pending',
            details: {
              eventType: f.eventType?.trim() || undefined, serviceType: f.serviceType?.trim() || undefined,
              location: f.location?.trim() || undefined, notes: f.notes?.trim() || undefined,
              menuItems: f.menuItems?.length ? f.menuItems : undefined,
            },
          });
          return {
            status: 'done', message: `Booking #${saved.id} requested. ${item.name} will approve or reject it; nothing is charged now.`,
            links: [{ label: 'View my bookings', url: '/account/bookings' }],
          };
        }
        case 'rent': {
          const check = checkRental(f, today);
          if (check.problems.length || check.missing.length) return failed(problemText(check));
          const product = await this.product(f.productId);
          if (!product || !['rent', 'both'].includes(product.offerType)) return failed('This product is no longer for rent.');
          const closed = productOpen(product.availability, f.startDate!, f.endDate!) || (await this.undeliverable(product));
          if (closed) return failed(closed);
          const quote = rentalQuote(product, f.startDate!, f.endDate!, f.quantity!);
          if (!quote) return failed('This product has no rental price.');
          if (!sameMoney(proposal.total, quote.totalDue)) return this.changed(quote.totalDue);
          const stock = await this.inventory.validateRental({
            companyId: product.companyId ?? '', productId: product.id, quantity: f.quantity!, startDate: f.startDate!, endDate: f.endDate!,
          });
          if (!stock.approved) return failed(stock.issues.join(' '));
          await this.router.navigate(['/rentals/checkout'], {
            queryParams: { productId: product.id, startDate: f.startDate, endDate: f.endDate, quantity: f.quantity },
          });
          return { status: 'done', message: 'Rental checkout is open with your dates and quantity. Add the delivery address and pay there.', links: [] };
        }
        case 'buy': {
          const check = checkPurchase(f);
          if (check.problems.length || check.missing.length) return failed(problemText(check));
          const product = await this.product(f.productId);
          if (!product || !['sale', 'both'].includes(product.offerType)) return failed('This product is no longer for sale.');
          const closed = productOpen(product.availability, today) || (await this.undeliverable(product));
          if (closed) return failed(closed);
          const balance = (await firstValueFrom(this.inventory.readForProducts([product]))).get(product.id);
          if (!balance || balance.saleAvailable === null) return failed('Stock could not be checked. Try again in a moment.');
          if (f.quantity! > balance.saleAvailable) return failed(`Only ${balance.saleAvailable} ${product.name} can be bought right now.`);
          const total = purchaseQuote(product.salePrice, f.quantity!).total;
          if (!sameMoney(proposal.total, total)) return this.changed(total);
          const note = await this.cart.run({ type: 'addToCart', label: 'Add to cart', productId: product.id, quantity: f.quantity! });
          if (!note.startsWith('Added')) return failed(note || 'The item was not added to your cart.');
          return {
            status: 'done', message: `${note.replace(/\.$/, '')}: ${f.quantity} × ${product.name}. Review the cart and pay at checkout.`,
            links: [{ label: 'Open cart', url: '/cart' }, { label: 'Go to checkout', url: '/checkout' }],
          };
        }
        case 'create_event': {
          const check = checkEvent(f, today);
          if (check.problems.length || check.missing.length) return failed(problemText(check));
          const saved = await this.events.create({
            customerId: uid, name: f.name!.trim(), type: f.eventType!.trim(), date: f.date!, location: f.location!.trim(),
            attendees: f.guests!, budget: f.budget!, description: f.description?.trim() ?? '', requirements: [],
          });
          return { status: 'done', message: `Event "${saved.name}" created.`, links: [{ label: 'Open the event', url: `/events/${saved.id}` }] };
        }
        case 'cancel_booking': {
          const booking = f.bookingId ? await this.bookings.find(f.bookingId) : null;
          if (!booking || booking.customerId !== uid) return failed('That booking is not one of yours.');
          if (booking.status !== 'pending' && booking.status !== 'approved') return failed(`Booking #${booking.id} is ${booking.status}, so it can't be cancelled.`);
          await this.bookings.updateStatus(booking.id, 'cancelled');
          return { status: 'done', message: `Booking #${booking.id} is cancelled.`, links: [{ label: 'View my bookings', url: '/account/bookings' }] };
        }
      }
    } catch (error) {
      return failed(error instanceof Error && error.message ? error.message : 'That did not work. Try again.');
    }
  }

  /** The signed-in customer's uid, or why the action can't run. */
  private async customer(): Promise<string | AgentOutcome> {
    const access = await this.auth.sessionAccess().catch(() => undefined);
    if (access === null) return { status: 'login', message: 'Log in with your customer account to confirm. Your conversation is kept.' };
    if (!access) return failed('Your account could not be checked. Try again.');
    if (access.isAdmin || access.account?.accountType !== 'customer') return failed('This needs a customer account. Log in as a customer to do it.');
    return access.user.uid;
  }

  private async product(id: string | undefined): Promise<CatalogProduct | null> {
    return id ? firstValueFrom(this.products.getById(id)) : null;
  }

  private async undeliverable(product: CatalogProduct): Promise<string> {
    return (await this.commerce.undeliverable([product])).has(product.id)
      ? `${product.name} can't be delivered right now (its company has no approved delivery partner).`
      : '';
  }

  private changed(total: number): AgentOutcome {
    return { status: 'changed', total, message: `The price changed to ${jod(total)}. Check it and confirm again.` };
  }
}
