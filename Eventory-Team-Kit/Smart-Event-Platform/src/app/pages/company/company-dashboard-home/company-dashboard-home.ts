import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';
import { UiEmptyState, UiIcon, UiPageHeader, UiStat } from '../../../shared/ui';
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
  /** Integration 2026-12-09: companies sell and rent; service providers offer services. */
  for: 'company' | 'provider';
}

/** Page 41 (P6 Amani). Live figures for the signed-in company only (see company-metrics.ts). */
@Component({
  selector: 'app-company-dashboard-home',
  imports: [FormsModule, RouterLink, UiPageHeader, UiStat, UiEmptyState, UiIcon],
  templateUrl: './company-dashboard-home.html',
  styleUrls: ['../dashboard.css', './company-dashboard-home.css'],
})
export class CompanyDashboardHome {
  private readonly metricsSource = inject(CompanyMetrics);
  /** Page 41 serves /company and /provider (integration 2026-12-09); links stay in the same area. */
  protected readonly base = inject(Router).url.startsWith('/provider') ? '/provider' : '/company';
  protected readonly audience: 'company' | 'provider' = this.base === '/provider' ? 'provider' : 'company';
  protected readonly quickLinks = (this.audience === 'provider'
    ? [
        { label: 'Bookings', route: '/provider/bookings' },
        { label: 'Services', route: '/provider/services' },
      ]
    : [
        { label: 'Orders', route: '/company/orders' },
        { label: 'Rentals', route: '/company/rentals' },
        { label: 'Products', route: '/company/products' },
        { label: 'Inventory', route: '/company/inventory' },
        { label: 'Delivery partner', route: '/company/delivery-partner' },
      ]);

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly periodError = signal('');
  protected readonly period = signal<Period | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly noCompany = signal(false);
  protected readonly data = signal<CompanyData | null>(null);

  protected readonly metrics = computed<DashboardMetric[]>(() => {
    const data = this.data();
    if (!data) return [];
    const period = this.period();
    const value = <T>(source: SourceResult<T>, read: (records: T[]) => string) => (source.ok ? read(source.records) : null);
    const jod = (amount: number) => amount.toFixed(3).replace(/\.?0+$/, '') + ' JOD';
    return [
      { label: 'Total sales', value: value(data.orders, (o) => jod(salesTotal(o, period))), note: 'Your share of confirmed, shipped and delivered orders', for: 'company' as const },
      { label: 'Rental revenue', value: value(data.rentals, (r) => jod(rentalTotal(r, period))), note: 'Your share of approved, delivered and returned rentals', for: 'company' as const },
      { label: 'Active products', value: value(data.products, (p) => String(p.filter((x) => (x.availability as { available?: boolean } | null)?.available !== false).length)), note: 'Available products in your catalog', for: 'company' as const },
      { label: 'Items out on rent', value: value(data.rentals, (r) => String(r.filter((x) => x.status === 'delivered').reduce((s, x) => s + (Number(x.quantity) || 0), 0))), note: 'Rentals with status Delivered', for: 'company' as const },
      { label: 'Orders', value: value(data.orders, (o) => String(o.filter((x) => inPeriod(x.createdAt, period)).length)), note: 'All statuses', for: 'company' as const },
      { label: 'Booking revenue', value: value(data.bookings, (b) => jod(bookingTotal(b, period))), note: 'Approved and completed bookings', for: 'provider' as const },
      { label: 'Bookings', value: value(data.bookings, (b) => String(b.filter((x) => inPeriod(x.date, period)).length)), note: 'All statuses', for: 'provider' as const },
      { label: 'Services', value: value(data.services, (s) => String(s.length)), note: 'Published services', for: 'provider' as const },
    ].filter((metric) => metric.for === this.audience);
  });

  protected readonly partialFailure = computed(() => {
    const data = this.data();
    if (!data) return false;
    const sources = this.audience === 'provider' ? [data.bookings, data.services] : [data.orders, data.rentals, data.products];
    return sources.some((s) => !s.ok);
  });

  protected readonly pendingWork = computed(() => {
    const data = this.data();
    if (!data) return [];
    const count = <T>(source: SourceResult<T>, match: (record: T) => boolean) => (source.ok ? source.records.filter(match).length : null);
    return [
      { label: 'Orders awaiting confirmation', value: count(data.orders, (o) => o.status === 'pending'), route: '/company/orders', for: 'company' },
      { label: 'Rentals awaiting approval', value: count(data.rentals, (r) => r.status === 'pending'), route: '/company/rentals', for: 'company' },
      { label: 'Bookings awaiting approval', value: count(data.bookings, (b) => b.status === 'pending'), route: '/provider/bookings', for: 'provider' },
    ].filter((item) => item.for === this.audience);
  });

  protected readonly topProducts = computed(() => {
    const data = this.data();
    if (!data?.orders.ok) return [];
    const totals = new Map<string, { name: string; quantity: number }>();
    for (const order of data.orders.records) {
      if (!['confirmed', 'shipped', 'delivered'].includes(order.status) || !inPeriod(order.createdAt, this.period())) continue;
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
