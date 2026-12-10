import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { Booking } from '../../../models/booking';
import type { Order } from '../../../models/order';
import type { Rental } from '../../../models/rental';
import { isValidDateRange } from '../../../utils/date-range';
import { todayIso } from '../../../services/rental-rules';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { type IconName, UiEmptyState, UiIcon } from '../../../shared/ui';
import { shortDateLabel } from '../../rentals/rental-format';
import {
  CompanyMetrics,
  bookingTotal,
  inPeriod,
  rentalTotal,
  salesTotal,
  type CompanyData,
  type Period,
  type SourceResult,
} from '../company-metrics';

interface DashboardMetric {
  label: string;
  /** Null when its source couldn't be loaded: shown as a dash. */
  value: string | null;
  unit: string;
  note: string;
}

/** One record waiting for the company's or provider's answer, shown as a card. */
interface WaitingCard {
  key: string;
  kind: string;
  icon: IconName;
  reference: string;
  title: string;
  lines: { icon: IconName; text: string }[];
  amount: number;
  route: string;
  cta: string;
  sortKey: string;
}

const BOOKING_KIND: Record<string, string> = { service: 'Service', venue: 'Venue', catering: 'Catering' };
const SOLD = ['confirmed', 'shipped', 'delivered', 'completed'];
const formatJod = (amount: number) => amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Page 41 (P6 Amani). Figures for the signed-in company only (see company-metrics.ts).
 * Serves /company (sales and rentals) and /provider (bookings and services).
 * Rework 2026-12-10 (same layout as the delivery home): a navy summary banner with the key figures for
 * the chosen period, the records waiting for an answer as cards, then recent activity.
 */
@Component({
  selector: 'app-company-dashboard-home',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, OrderStatusBadge, StatusBadge, UiEmptyState, UiIcon],
  templateUrl: './company-dashboard-home.html',
  styleUrls: ['../dashboard.css', '../dashboard-kit.css', './company-dashboard-home.css'],
})
export class CompanyDashboardHome {
  private readonly metricsSource = inject(CompanyMetrics);
  protected readonly base = inject(Router).url.startsWith('/provider') ? '/provider' : '/company';
  protected readonly audience: 'company' | 'provider' = this.base === '/provider' ? 'provider' : 'company';
  protected readonly dateLabel = shortDateLabel;
  private readonly today = todayIso();
  protected readonly now = new Date();
  protected readonly greeting = this.now.getHours() < 12 ? 'Good morning' : this.now.getHours() < 18 ? 'Good afternoon' : 'Good evening';

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly periodError = signal('');
  protected readonly period = signal<Period | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly noCompany = signal(false);
  protected readonly data = signal<CompanyData | null>(null);

  private readonly productNames = computed(() => {
    const products = this.data()?.products;
    return new Map(products?.ok ? products.records.map((p) => [p.id, p.name]) : []);
  });
  private readonly serviceNames = computed(() => {
    const services = this.data()?.services;
    return new Map(services?.ok ? services.records.map((s) => [s.id, s.name]) : []);
  });

  /** Waiting counts; null when the source couldn't be loaded. */
  private count<T>(source: SourceResult<T> | undefined, match: (record: T) => boolean): number | null {
    return source?.ok ? source.records.filter(match).length : null;
  }
  protected readonly pendingOrders = computed(() => this.count(this.data()?.orders, (o) => o.status === 'pending'));
  protected readonly pendingRentals = computed(() => this.count(this.data()?.rentals, (r) => r.status === 'pending'));
  protected readonly pendingBookings = computed(() => this.count(this.data()?.bookings, (b) => b.status === 'pending'));
  protected readonly outOfStock = computed(() => {
    const products = this.data()?.products;
    return products?.ok ? products.records.filter((p) => Number(p.quantity) === 0).map((p) => p.name) : [];
  });

  /** True when a source behind the waiting list failed: never claim "all caught up" then. */
  protected readonly waitingUnknown = computed(() =>
    this.audience === 'provider' ? this.pendingBookings() === null : this.pendingOrders() === null || this.pendingRentals() === null,
  );

  /** Total waiting for an answer, for the section badge. */
  protected readonly waitingCount = computed(() =>
    this.audience === 'provider' ? (this.pendingBookings() ?? 0) : (this.pendingOrders() ?? 0) + (this.pendingRentals() ?? 0),
  );

  /** Orders, rental requests or bookings waiting for an answer, most urgent first. */
  private readonly waiting = computed<WaitingCard[]>(() => {
    const data = this.data();
    if (!data) return [];
    if (this.audience === 'provider') {
      return data.bookings.ok ? data.bookings.records.filter((b) => b.status === 'pending').map((b) => this.bookingCard(b)).sort(bySortKey) : [];
    }
    const orders = data.orders.ok ? data.orders.records.filter((o) => o.status === 'pending').map((o) => this.orderCard(o, data.company.id)) : [];
    const rentals = data.rentals.ok ? data.rentals.records.filter((r) => r.status === 'pending').map((r) => this.rentalCard(r)) : [];
    return [...orders, ...rentals].sort(bySortKey);
  });
  protected readonly shownWaiting = computed(() => this.waiting().slice(0, 6));

  protected readonly lead = computed(() => {
    if (this.audience === 'provider') {
      if (this.pendingBookings() === null) return "We couldn't check your booking requests. Refresh to try again.";
      const bookings = this.pendingBookings() ?? 0;
      return bookings
        ? `${plural(bookings, 'booking request is', 'booking requests are')} waiting for your answer.`
        : 'No booking requests are waiting. Here is how your services are doing.';
    }
    const parts = [
      this.pendingOrders() ? plural(this.pendingOrders()!, 'order', 'orders') : '',
      this.pendingRentals() ? plural(this.pendingRentals()!, 'rental request', 'rental requests') : '',
    ].filter(Boolean);
    const stock = this.outOfStock().length ? ` ${plural(this.outOfStock().length, 'product is', 'products are')} out of stock.` : '';
    if (!parts.length) return (this.waitingUnknown() ? "We couldn't check every order and rental request. Refresh to try again." : 'Nothing is waiting for your answer.') + stock;
    const total = (this.pendingOrders() ?? 0) + (this.pendingRentals() ?? 0);
    return `${parts.join(' and ')} ${total === 1 ? 'is' : 'are'} waiting for you.${stock}`;
  });

  /** The banner's main button goes to whatever needs an answer first. */
  protected readonly primaryAction = computed(() => {
    if (this.audience === 'provider') return { label: this.pendingBookings() ? 'Answer bookings' : 'Open bookings', route: '/provider/bookings' };
    if (this.pendingOrders()) return { label: 'Review orders', route: '/company/orders' };
    if (this.pendingRentals()) return { label: 'Review rental requests', route: '/company/rentals' };
    return { label: 'Open orders', route: '/company/orders' };
  });

  protected readonly metrics = computed<DashboardMetric[]>(() => {
    const data = this.data();
    if (!data) return [];
    const period = this.period();
    const value = <T>(source: SourceResult<T>, read: (records: T[]) => string) => (source.ok ? read(source.records) : null);
    if (this.audience === 'provider') {
      return [
        { label: 'Booking revenue', value: value(data.bookings, (b) => formatJod(bookingTotal(b, period))), unit: 'JOD', note: 'Approved and completed' },
        { label: 'Bookings', value: value(data.bookings, (b) => String(b.filter((x) => inPeriod(x.date, period)).length)), unit: '', note: 'All statuses' },
        { label: 'Waiting for you', value: value(data.bookings, (b) => String(b.filter((x) => x.status === 'pending').length)), unit: '', note: 'Booking requests' },
        { label: 'Services', value: value(data.services, (s) => String(s.length)), unit: '', note: 'Published' },
      ];
    }
    return [
      { label: 'Sales', value: value(data.orders, (o) => formatJod(salesTotal(o, period))), unit: 'JOD', note: 'Your share of confirmed orders' },
      { label: 'Rental revenue', value: value(data.rentals, (r) => formatJod(rentalTotal(r, period))), unit: 'JOD', note: 'Your share of approved rentals' },
      { label: 'Orders', value: value(data.orders, (o) => String(o.filter((x) => inPeriod(x.createdAt, period)).length)), unit: '', note: 'All statuses' },
      {
        label: 'Items out on rent',
        value: value(data.rentals, (r) => String(r.filter((x) => x.status === 'delivered').reduce((s, x) => s + (Number(x.quantity) || 0), 0))),
        unit: '',
        note: 'Delivered, not yet returned',
      },
    ];
  });

  protected readonly partialFailure = computed(() => {
    const data = this.data();
    if (!data) return false;
    const sources = this.audience === 'provider' ? [data.bookings, data.services] : [data.orders, data.rentals, data.products];
    return sources.some((s) => !s.ok);
  });

  /** The five newest orders, whatever their status, named by what was bought. */
  protected readonly recentOrders = computed(() => {
    const data = this.data();
    if (!data?.orders.ok) return [];
    return [...data.orders.records]
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .slice(0, 5)
      .map((order) => ({ order, title: itemsTitle(order, data.company.id) }));
  });

  /** Approved rentals that start today or later, soonest first (pending ones are cards above). */
  protected readonly upcomingRentals = computed(() => {
    const data = this.data();
    if (!data?.rentals.ok) return [];
    return data.rentals.records
      .filter((r) => r.status === 'approved' && r.startDate >= this.today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 5)
      .map((rental) => ({ rental, name: this.rentalName(rental) }));
  });

  /** Approved bookings from today on, soonest first (pending ones are cards above). */
  protected readonly upcomingBookings = computed(() => {
    const bookings = this.data()?.bookings;
    if (!bookings?.ok) return [];
    return bookings.records
      .filter((b) => b.status === 'approved' && b.date >= this.today)
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .slice(0, 5)
      .map((booking) => ({ booking, name: this.bookingName(booking) }));
  });

  /** The provider's services with how many bookings each has had. */
  protected readonly services = computed(() => {
    const data = this.data();
    if (!data?.services.ok) return [];
    const counts = new Map<string, number>();
    for (const b of data.bookings.ok ? data.bookings.records : []) counts.set(b.itemId, (counts.get(b.itemId) ?? 0) + 1);
    return data.services.records
      .map((service) => ({ service, bookings: counts.get(service.id) ?? 0 }))
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 5);
  });

  protected readonly topProducts = computed(() => {
    const data = this.data();
    if (!data?.orders.ok) return [];
    const totals = new Map<string, { name: string; quantity: number }>();
    for (const order of data.orders.records) {
      if (!SOLD.includes(order.status) || !inPeriod(order.createdAt, this.period())) continue;
      for (const item of order.items) {
        if (item.companyId !== data.company.id) continue;
        const entry = totals.get(item.productId) ?? { name: item.productName, quantity: 0 };
        entry.quantity += Number(item.quantity) || 0;
        totals.set(item.productId, entry);
      }
    }
    const top = [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
    const most = top[0]?.quantity || 1;
    return top.map((p) => ({ ...p, share: Math.round((p.quantity / most) * 100) }));
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const data = await this.metricsSource.load();
      this.noCompany.set(!data);
      this.data.set(data);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected applyPeriod(): void {
    const start = this.startDate();
    const end = this.endDate();
    if (!isValidDateRange(start, end)) {
      this.periodError.set('Enter a valid start and end date. The start must be on or before the end.');
      return;
    }
    this.periodError.set('');
    this.period.set({ start, end });
  }

  protected clearPeriod(): void {
    this.startDate.set('');
    this.endDate.set('');
    this.periodError.set('');
    this.period.set(null);
  }

  private rentalName(rental: Rental): string {
    return rental.productName || this.productNames().get(rental.productId) || 'Product unavailable';
  }

  private bookingName(booking: Booking): string {
    return this.serviceNames().get(booking.itemId) ?? `${BOOKING_KIND[booking.bookingType] ?? 'Service'} booking`;
  }

  private orderCard(order: Order, companyId: string): WaitingCard {
    const mine = order.items.filter((item) => item.companyId === companyId);
    const amount = mine.reduce((sum, item) => sum + Math.round((Number(item.unitPrice) || 0) * (Number(item.quantity) || 0) * 1000), 0) / 1000;
    const lines: WaitingCard['lines'] = [{ icon: 'clock', text: `Placed ${dayLabel(order.createdAt)}` }];
    if (order.address?.city) lines.push({ icon: 'location', text: `Deliver to ${[order.address.line1, order.address.city].filter(Boolean).join(', ')}` });
    lines.push({ icon: 'box', text: plural(mine.reduce((s, i) => s + (Number(i.quantity) || 0), 0), 'item', 'items') + ' from you' });
    return {
      key: 'order-' + order.id,
      kind: 'Order',
      icon: 'cart',
      reference: '#' + order.id,
      title: itemsTitle(order, companyId),
      lines,
      amount,
      route: '/company/orders',
      cta: 'Review order',
      sortKey: (order.createdAt ?? '').slice(0, 10),
    };
  }

  private rentalCard(rental: Rental): WaitingCard {
    const days = Math.max(1, Math.round((Date.parse(rental.endDate) - Date.parse(rental.startDate)) / 86_400_000) + 1);
    const lines: WaitingCard['lines'] = [
      { icon: 'calendar', text: `${shortDateLabel(rental.startDate)} – ${shortDateLabel(rental.endDate)} · ${plural(days, 'day', 'days')}` },
    ];
    if (rental.deliveryAddress) lines.push({ icon: 'location', text: `Deliver to ${rental.deliveryAddress}` });
    if (rental.deposit) lines.push({ icon: 'info', text: `${formatJod(rental.deposit)} JOD deposit` });
    return {
      key: 'rental-' + rental.id,
      kind: 'Rental',
      icon: 'calendar',
      reference: '#' + rental.id,
      title: `${this.rentalName(rental)} × ${rental.quantity}`,
      lines,
      amount: Number(rental.totalPrice) || 0,
      route: '/company/rentals',
      cta: 'Review request',
      sortKey: rental.startDate,
    };
  }

  private bookingCard(booking: Booking): WaitingCard {
    const lines: WaitingCard['lines'] = [
      { icon: 'calendar', text: `${shortDateLabel(booking.date)}${booking.time ? ' · ' + booking.time : ''}` },
      { icon: 'users', text: plural(Number(booking.guests) || 0, 'guest', 'guests') + (booking.details?.eventType ? ` · ${booking.details.eventType}` : '') },
    ];
    if (booking.details?.location) lines.push({ icon: 'location', text: booking.details.location });
    return {
      key: 'booking-' + booking.id,
      kind: BOOKING_KIND[booking.bookingType] ?? 'Booking',
      icon: 'party',
      reference: '#' + booking.id,
      title: this.bookingName(booking),
      lines,
      amount: Number(booking.price) || 0,
      route: '/provider/bookings',
      cta: 'Answer request',
      sortKey: booking.date,
    };
  }
}

function bySortKey(a: WaitingCard, b: WaitingCard): number {
  return a.sortKey.localeCompare(b.sortKey);
}

/** "Folding chairs × 40, Round table × 6" for this company's items, or "+2 more" past two. */
function itemsTitle(order: Order, companyId: string): string {
  const mine = order.items.filter((item) => item.companyId === companyId);
  const items = mine.length ? mine : order.items;
  const named = items.slice(0, 2).map((item) => `${item.productName} × ${item.quantity}`);
  return named.join(', ') + (items.length > 2 ? ` +${items.length - 2} more` : '') || 'Order';
}

function dayLabel(iso: string | undefined): string {
  return iso ? shortDateLabel(iso.slice(0, 10)) : 'recently';
}
