import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';
import { todayIso } from '../../../services/rental-rules';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { UiEmptyState, UiIcon, UiPageHeader, UiStat } from '../../../shared/ui';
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
  value: string | null;
  note: string;
}

interface ActionItem {
  label: string;
  value: number | null;
  route: string;
}

const jod = (amount: number) => amount.toFixed(3).replace(/\.?0+$/, '') + ' JOD';

/**
 * Page 41 (P6 Amani). Figures for the signed-in company only (see company-metrics.ts).
 * Serves /company (sales and rentals) and /provider (bookings and services).
 * Rework 2026-12-09: what needs action first, then four key figures, then recent activity.
 */
@Component({
  selector: 'app-company-dashboard-home',
  imports: [DatePipe, FormsModule, RouterLink, OrderStatusBadge, StatusBadge, UiPageHeader, UiStat, UiEmptyState, UiIcon],
  templateUrl: './company-dashboard-home.html',
  styleUrls: ['../dashboard.css', './company-dashboard-home.css'],
})
export class CompanyDashboardHome {
  private readonly metricsSource = inject(CompanyMetrics);
  protected readonly base = inject(Router).url.startsWith('/provider') ? '/provider' : '/company';
  protected readonly audience: 'company' | 'provider' = this.base === '/provider' ? 'provider' : 'company';
  protected readonly dateLabel = shortDateLabel;
  private readonly today = todayIso();

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly periodError = signal('');
  protected readonly period = signal<Period | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly noCompany = signal(false);
  protected readonly data = signal<CompanyData | null>(null);

  /** Requests waiting for a decision, plus products with no stock left. */
  protected readonly actions = computed<ActionItem[]>(() => {
    const data = this.data();
    if (!data) return [];
    const count = <T>(source: SourceResult<T>, match: (record: T) => boolean) => (source.ok ? source.records.filter(match).length : null);
    if (this.audience === 'provider') {
      return [{ label: 'Bookings waiting for your answer', value: count(data.bookings, (b) => b.status === 'pending'), route: '/provider/bookings' }];
    }
    return [
      { label: 'Orders waiting for confirmation', value: count(data.orders, (o) => o.status === 'pending'), route: '/company/orders' },
      { label: 'Rental requests waiting for approval', value: count(data.rentals, (r) => r.status === 'pending'), route: '/company/rentals' },
      { label: 'Products out of stock', value: count(data.products, (p) => Number(p.quantity) === 0), route: '/company/inventory' },
    ];
  });
  protected readonly allClear = computed(() => this.actions().every((item) => item.value === 0));

  protected readonly metrics = computed<DashboardMetric[]>(() => {
    const data = this.data();
    if (!data) return [];
    const period = this.period();
    const value = <T>(source: SourceResult<T>, read: (records: T[]) => string) => (source.ok ? read(source.records) : null);
    if (this.audience === 'provider') {
      return [
        { label: 'Booking revenue', value: value(data.bookings, (b) => jod(bookingTotal(b, period))), note: 'Approved and completed' },
        { label: 'Bookings', value: value(data.bookings, (b) => String(b.filter((x) => inPeriod(x.date, period)).length)), note: 'All statuses' },
        { label: 'Services', value: value(data.services, (s) => String(s.length)), note: 'Published' },
      ];
    }
    return [
      { label: 'Sales', value: value(data.orders, (o) => jod(salesTotal(o, period))), note: 'Your share of confirmed orders' },
      { label: 'Rental revenue', value: value(data.rentals, (r) => jod(rentalTotal(r, period))), note: 'Your share of approved rentals' },
      { label: 'Orders', value: value(data.orders, (o) => String(o.filter((x) => inPeriod(x.createdAt, period)).length)), note: 'All statuses' },
      { label: 'Items out on rent', value: value(data.rentals, (r) => String(r.filter((x) => x.status === 'delivered').reduce((s, x) => s + (Number(x.quantity) || 0), 0))), note: 'Delivered, not yet returned' },
    ];
  });

  protected readonly partialFailure = computed(() => {
    const data = this.data();
    if (!data) return false;
    const sources = this.audience === 'provider' ? [data.bookings, data.services] : [data.orders, data.rentals, data.products];
    return sources.some((s) => !s.ok);
  });

  /** The five newest orders, whatever their status. */
  protected readonly recentOrders = computed(() => {
    const orders = this.data()?.orders;
    if (!orders?.ok) return [];
    return [...orders.records].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).slice(0, 5);
  });

  /** Pending and approved rentals that start today or later, soonest first. */
  protected readonly upcomingRentals = computed(() => {
    const data = this.data();
    if (!data?.rentals.ok) return [];
    const names = new Map(data.products.ok ? data.products.records.map((p) => [p.id, p.name]) : []);
    return data.rentals.records
      .filter((r) => (r.status === 'pending' || r.status === 'approved') && r.startDate >= this.today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 5)
      .map((rental) => ({ rental, name: names.get(rental.productId) ?? 'Product unavailable' }));
  });

  /** Pending and approved bookings from today on, soonest first. */
  protected readonly upcomingBookings = computed(() => {
    const bookings = this.data()?.bookings;
    if (!bookings?.ok) return [];
    return bookings.records
      .filter((b) => (b.status === 'pending' || b.status === 'approved') && b.date >= this.today)
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .slice(0, 5);
  });

  protected readonly topProducts = computed(() => {
    const data = this.data();
    if (!data?.orders.ok) return [];
    const totals = new Map<string, { name: string; quantity: number }>();
    for (const order of data.orders.records) {
      if (!['confirmed', 'shipped', 'delivered', 'completed'].includes(order.status) || !inPeriod(order.createdAt, this.period())) continue;
      for (const item of order.items) {
        if (item.companyId !== data.company.id) continue;
        const entry = totals.get(item.productId) ?? { name: item.productName, quantity: 0 };
        entry.quantity += Number(item.quantity) || 0;
        totals.set(item.productId, entry);
      }
    }
    return [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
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
}
