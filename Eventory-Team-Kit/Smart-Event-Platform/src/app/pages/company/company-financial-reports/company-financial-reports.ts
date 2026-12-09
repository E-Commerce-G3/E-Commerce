import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid, UiStat } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';
import {
  CompanyMetrics,
  bookingTotal,
  deliveryFees,
  rentalTotal,
  salesTotal,
  type CompanyData,
  type Period,
} from '../company-metrics';

interface MonthRow {
  month: string;
  sales: number;
  rentals: number;
  bookings: number;
  total: number;
}

/** Page 49 (P6 Amani). Revenue of the signed-in company only; definitions in company-metrics.ts. */
@Component({
  selector: 'app-company-financial-reports',
  imports: [FormsModule, RouterLink, UiPageHeader, UiIcon, UiStat, UiEmptyState, UiSkeletonGrid],
  templateUrl: './company-financial-reports.html',
  styleUrls: ['../dashboard.css', './company-financial-reports.css'],
})
export class CompanyFinancialReports {
  private readonly metricsSource = inject(CompanyMetrics);
  /** Page 49 serves /company (sales, rentals) and /provider (bookings), integration 2026-12-09. */
  protected readonly base = inject(Router).url.startsWith('/provider') ? '/provider' : '/company';
  protected readonly isProvider = this.base === '/provider';

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly period = signal<Period | null>(null);
  protected readonly periodError = signal('');
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly noCompany = signal(false);
  protected readonly data = signal<CompanyData | null>(null);

  protected readonly totals = computed(() => {
    const data = this.data();
    const period = this.period();
    if (!data) return null;
    // Each account type counts only its own business; the other sources are 0.
    const sales = this.isProvider ? 0 : data.orders.ok ? salesTotal(data.orders.records, period) : null;
    const rentals = this.isProvider ? 0 : data.rentals.ok ? rentalTotal(data.rentals.records, period) : null;
    const bookings = !this.isProvider ? 0 : data.bookings.ok ? bookingTotal(data.bookings.records, period) : null;
    const total = sales === null || rentals === null || bookings === null ? null : round(sales + rentals + bookings);
    const delivery = data.orders.ok && data.rentals.ok ? deliveryFees(data.orders.records, data.rentals.records, period) : null;
    return { sales, rentals, bookings, total, delivery };
  });

  protected readonly months = computed<MonthRow[]>(() => {
    const data = this.data();
    if (!data) return [];
    const period = this.period();
    const keys = new Set<string>();
    const add = (date: string | undefined) => date && /^\d{4}-\d{2}/.test(date) && keys.add(date.slice(0, 7));
    if (data.orders.ok) data.orders.records.forEach((o) => add(o.createdAt));
    if (data.rentals.ok) data.rentals.records.forEach((r) => add(r.startDate));
    if (data.bookings.ok) data.bookings.records.forEach((b) => add(b.date));
    return [...keys]
      .sort()
      .reverse()
      .map((month) => {
        const range = monthRange(month, period);
        if (!range) return null;
        const sales = !this.isProvider && data.orders.ok ? salesTotal(data.orders.records, range) : 0;
        const rentals = !this.isProvider && data.rentals.ok ? rentalTotal(data.rentals.records, range) : 0;
        const bookings = this.isProvider && data.bookings.ok ? bookingTotal(data.bookings.records, range) : 0;
        return { month, sales, rentals, bookings, total: round(sales + rentals + bookings) };
      })
      .filter((row): row is MonthRow => !!row && row.total > 0);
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
    this.period.set(null);
    this.periodError.set('');
  }

  protected money(value: number | null): string {
    return value === null ? '—' : value.toFixed(3).replace(/\.?0+$/, '');
  }
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** The month's days, clipped to the selected period; null when they do not overlap. */
function monthRange(month: string, period: Period | null): Period | null {
  const start = month + '-01';
  const end = month + '-31';
  if (!period) return { start, end };
  const clipped = { start: start > period.start ? start : period.start, end: end < period.end ? end : period.end };
  return clipped.start <= clipped.end ? clipped : null;
}
