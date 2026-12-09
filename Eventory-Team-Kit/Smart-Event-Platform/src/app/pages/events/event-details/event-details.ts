import { UiIcon, UiPageHeader, UiPhoto } from '../../../shared/ui';
import { CurrencyPipe } from '@angular/common';
import { EventPlannerPage } from '../../ai/a/event-planner/event-planner';
import { EventDashboardPage } from '../../ai/a/events/event-dashboard';
import { Component, computed, DestroyRef, inject, type OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Booking } from '../../../models/booking';
import type { EventRecord } from '../../../models/event';
import { AuthService } from '../../../services/auth';
import { BookingCatalog, type LinkedTransaction } from '../../../services/booking-catalog';
import { BookingsApi } from '../../../services/bookings-api';
import { EventsApi } from '../../../services/events-api';
import { OrdersApi } from '../../../services/orders-api';
import { RentalsApi } from '../../../services/rentals-api';
import { firstValueFrom } from 'rxjs';
import { locationLabel } from '../../booking-flow/booking-rules';
import { BookingSummary } from '../../booking-flow/booking-summary';
import { StatusBadge } from '../../../shared/status-badge/status-badge';

@Component({
  selector: 'app-event-details',
  imports: [RouterLink, CurrencyPipe, BookingSummary, EventPlannerPage, EventDashboardPage, StatusBadge, UiPageHeader, UiIcon, UiPhoto],
  templateUrl: './event-details.html',
  styleUrls: ['../events.css', './event-details.css'],
})
export class EventDetails implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsApi);
  private readonly bookings = inject(BookingsApi);
  private readonly catalog = inject(BookingCatalog);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private version = 0;

  protected readonly event = signal<EventRecord | null>(null);
  protected readonly linkedBookings = signal<Booking[] | null>(null);
  protected readonly linkedOrders = signal<LinkedTransaction[] | null>(null);
  protected readonly linkedRentals = signal<LinkedTransaction[] | null>(null);
  protected readonly names = signal<Record<string, string>>({});
  protected readonly loading = signal(true);
  protected readonly loadingLinks = signal(true);
  protected readonly error = signal('');
  protected readonly locationLabel = locationLabel;
  protected readonly photo = computed(() => {
    const value = this.event()?.image;
    return value && /^https?:\/\/\S+$/i.test(value) ? value : '';
  });
  protected readonly committed = computed(() => {
    const approved = (this.linkedBookings() ?? []).filter((item) =>
      ['approved', 'completed'].includes(item.status) && Number.isFinite(item.price),
    );
    const orders = (this.linkedOrders() ?? []).filter((item) =>
      ['confirmed', 'shipped', 'delivered', 'completed'].includes(item.status) && Number.isFinite(item.totalPrice),
    );
    const rentals = (this.linkedRentals() ?? []).filter((item) =>
      ['approved', 'delivered', 'returned', 'returnedEarly'].includes(item.status) && Number.isFinite(item.totalPrice),
    );
    return approved.reduce((sum, item) => sum + item.price, 0) +
      [...orders, ...rentals].reduce((sum, item) => sum + item.totalPrice, 0);
  });
  protected readonly linkedDataComplete = computed(() =>
    this.linkedBookings() !== null && this.linkedOrders() !== null && this.linkedRentals() !== null,
  );

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => void this.load(params.get('id') ?? ''));
  }

  protected retry(): void { void this.load(this.route.snapshot.paramMap.get('id') ?? ''); }

  private async load(id: string): Promise<void> {
    const version = ++this.version;
    this.event.set(null);
    this.names.set({});
    this.linkedBookings.set(null);
    this.linkedOrders.set(null);
    this.linkedRentals.set(null);
    this.loading.set(true);
    this.loadingLinks.set(true);
    this.error.set('');
    try {
      const user = await this.auth.ready();
      const event = user && await this.events.findForCustomer(id, user.uid);
      if (!user || !event) throw new Error('This event could not be found in your account.');
      if (version !== this.version) return;
      this.event.set(event);
      this.loading.set(false);
      const results = await Promise.allSettled([
        this.bookings.list({ eventId: id, customerId: user.uid }),
        // Linked purchases and rentals through Ahmad's OrdersApi and Ghaith's RentalsApi.
        firstValueFrom(this.ordersApi.listByEvent(id)).then((rows) => ownLinks(rows, id, user.uid)),
        firstValueFrom(this.rentalsApi.listByEvent(id)).then((rows) => ownLinks(rows, id, user.uid)),
      ]);
      if (version !== this.version) return;
      const [bookings, orders, rentals] = results;
      if (bookings.status === 'fulfilled') this.linkedBookings.set(bookings.value);
      if (orders.status === 'fulfilled') this.linkedOrders.set(orders.value);
      if (rentals.status === 'fulfilled') this.linkedRentals.set(rentals.value);
      this.loadingLinks.set(false);
      if (bookings.status === 'fulfilled') {
        const names = await this.catalog.labels(bookings.value);
        if (version === this.version) this.names.set(names);
      }
    } catch (error) {
      if (version === this.version) {
        this.error.set(error instanceof Error ? error.message : 'Could not retrieve the event.');
      }
    } finally {
      if (version === this.version) {
        this.loading.set(false);
        this.loadingLinks.set(false);
      }
    }
  }
}

/** The signed-in customer's records for this event, in the shape the page lists. */
function ownLinks(
  rows: readonly { id: string; customerId: string; status: string; totalPrice: number; eventId?: string | null }[],
  eventId: string,
  customerId: string,
): LinkedTransaction[] {
  return rows
    .filter((row) => row.customerId === customerId && row.eventId === eventId)
    .map((row) => ({ id: row.id, customerId, eventId, status: row.status, totalPrice: Number(row.totalPrice) }));
}
