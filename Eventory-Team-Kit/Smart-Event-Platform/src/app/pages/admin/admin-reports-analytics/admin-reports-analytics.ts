import { DatePipe } from '@angular/common';
import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid, UiStat } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom, type Observable } from 'rxjs';
import { Booking } from '../../../models/booking';
import { Order } from '../../../models/order';
import { Rental } from '../../../models/rental';
import { AuthService } from '../../../services/auth';
import { BookingsApi } from '../../../services/bookings-api';
import { committedOrderStatuses, paymentSummary, purchaseRevenue } from '../../../services/commerce-reporting';
import { CateringApi } from '../../../services/catering-api';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';

type SourceKey = 'companies' | 'products' | 'services' | 'venues' | 'catering' | 'orders' | 'rentals' | 'bookings' | 'users' | 'categories';
type SourceState = 'loading' | 'ready' | 'error' | 'unavailable';
interface SourceRow { key: SourceKey; title: string; endpoint: string; state: SourceState; count: number | null; note: string; }
interface MonthRow { month: string; ordersCreated: number; rentalsStarting: number; bookingsScheduled: number; }

@Component({
  selector: 'app-admin-reports-analytics',
  imports: [DatePipe, RouterLink, UiPageHeader, UiIcon, UiStat, UiEmptyState, UiSkeletonGrid],
  templateUrl: './admin-reports-analytics.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', './admin-reports-analytics.css'],
})
export class AdminReportsAnalytics {
  private readonly companiesApi = inject(CompaniesApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly categoryService = inject(CategoryService);
  private readonly authService = inject(AuthService);

  protected readonly sources = signal<SourceRow[]>([
    { key: 'users', title: 'Customers', endpoint: 'Firebase RTDB users/', state: 'loading', count: null, note: 'Customer accounts. Company and provider accounts are counted on Manage Companies.' },
    { key: 'companies', title: 'Companies and providers', endpoint: 'Companies API /companies', state: 'loading', count: null, note: 'Company count only; company type values are not grouped.' },
    { key: 'products', title: 'Products', endpoint: 'Products API /products', state: 'loading', count: null, note: 'Raw listing count. Records without a valid product category appear in the data integrity report.' },
    { key: 'services', title: 'Services', endpoint: 'Services API /services', state: 'loading', count: null, note: 'Raw listing count. Records without a valid service category appear in the data integrity report.' },
    { key: 'venues', title: 'Venues', endpoint: 'Venues & Catering API /venues', state: 'loading', count: null, note: 'Raw listing count.' },
    { key: 'catering', title: 'Catering', endpoint: 'Venues & Catering API /catering', state: 'loading', count: null, note: 'Raw listing count.' },
    { key: 'orders', title: 'Orders', endpoint: 'Commerce API /orders', state: 'loading', count: null, note: 'All orders in any status. Sales are below.' },
    { key: 'rentals', title: 'Rentals', endpoint: 'Rental API /rentals', state: 'loading', count: null, note: 'Rental count only; deposit/payment values are not summed.' },
    { key: 'bookings', title: 'Bookings', endpoint: 'Booking & Events API /booking-events?recordType=booking', state: 'loading', count: null, note: 'Booking count only; event records are excluded.' },
    { key: 'categories', title: 'Categories', endpoint: 'Administration API /categories', state: 'loading', count: null, note: 'Counts only records using the approved product/service types; legacy sample rows are excluded.' },
  ]);

  protected readonly orders = signal<Order[]>([]);
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly startInput = signal('');
  protected readonly endInput = signal('');
  protected readonly periodStart = signal('');
  protected readonly periodEnd = signal('');
  protected readonly periodError = signal('');
  protected readonly activityLoading = computed(() => this.sources().some((source) =>
    ['orders', 'rentals', 'bookings'].includes(source.key) && source.state === 'loading'));
  protected readonly activityHasError = computed(() => this.sources().some((source) =>
    ['orders', 'rentals', 'bookings'].includes(source.key) && source.state === 'error'));
  protected readonly monthRows = computed(() => this.buildMonthRows());
  /** Period totals for the KPI row (sums of the month table). */
  protected readonly totals = computed(() => this.monthRows().reduce(
    (sum, row) => ({
      orders: sum.orders + row.ordersCreated,
      rentals: sum.rentals + row.rentalsStarting,
      bookings: sum.bookings + row.bookingsScheduled,
    }),
    { orders: 0, rentals: 0, bookings: 0 },
  ));
  protected readonly committedStatuses = committedOrderStatuses.join(', ');
  protected readonly revenue = computed(() => purchaseRevenue(this.periodOrders()));
  protected readonly payments = computed(() => paymentSummary(this.periodOrders()));
  private readonly periodOrders = computed(() =>
    this.orders().filter((order) => this.inPeriod(order.createdAt)),
  );
  protected readonly periodLabel = computed(() => this.periodStart() || this.periodEnd()
    ? `${this.periodStart() || 'Any date'} to ${this.periodEnd() || 'Any date'}`
    : 'All recorded dates');

  constructor() { void this.load(); void this.loadCategories(); void this.loadCustomers(); }

  protected async load(): Promise<void> {
    for (const row of this.sources()) {
      if (row.key !== 'users' && row.key !== 'categories') this.updateSource(row.key, 'loading', null);
    }
    await Promise.all([
      this.loadObservable('companies', this.companiesApi.getCompanies()),
      this.loadObservable('products', this.productsApi.list()),
      this.loadObservable('services', this.servicesApi.list()),
      this.loadObservable('venues', this.venuesApi.list()),
      this.loadObservable('catering', this.cateringApi.list()),
      this.loadOrders(),
      this.loadRentals(),
      this.loadBookings(),
    ]);
  }

  protected applyPeriod(): void {
    const start = this.startInput();
    const end = this.endInput();
    if ((start && !isDate(start)) || (end && !isDate(end))) {
      this.periodError.set('Choose valid calendar dates.');
      return;
    }
    if (start && end && start > end) {
      this.periodError.set('Start date must be on or before the end date.');
      return;
    }
    this.periodError.set('');
    this.periodStart.set(start);
    this.periodEnd.set(end);
  }

  protected resetPeriod(): void {
    this.startInput.set(''); this.endInput.set(''); this.periodStart.set(''); this.periodEnd.set(''); this.periodError.set('');
  }

  protected retry(): void { void this.load(); void this.loadCategories(); void this.loadCustomers(); }

  protected sourceState(key: SourceKey): SourceState {
    return this.sources().find((source) => source.key === key)?.state ?? 'unavailable';
  }

  private async loadObservable<T>(key: SourceKey, request: Observable<T[]>): Promise<void> {
    try { this.updateSource(key, 'ready', (await firstValueFrom(request)).length); }
    catch { this.updateSource(key, 'error', null); }
  }

  private async loadOrders(): Promise<void> {
    try {
      const rows = await firstValueFrom(this.ordersApi.list());
      this.orders.set(rows); this.updateSource('orders', 'ready', rows.length);
    } catch { this.updateSource('orders', 'error', null); }
  }

  private async loadRentals(): Promise<void> {
    try {
      const rows = await firstValueFrom(this.rentalsApi.list());
      this.rentals.set(rows); this.updateSource('rentals', 'ready', rows.length);
    } catch { this.updateSource('rentals', 'error', null); }
  }

  private async loadBookings(): Promise<void> {
    try {
      const rows = await this.bookingsApi.list();
      this.bookings.set(rows); this.updateSource('bookings', 'ready', rows.length);
    } catch { this.updateSource('bookings', 'error', null); }
  }

  private async loadCategories(): Promise<void> {
    try {
      const rows = await firstValueFrom(this.categoryService.getCategories());
      this.updateSource('categories', 'ready', rows.filter((category) => ['product', 'service'].includes(category.type)).length);
    } catch { this.updateSource('categories', 'error', null); }
  }

  private async loadCustomers(): Promise<void> {
    try {
      const accounts = await this.authService.listAccounts();
      this.updateSource('users', 'ready', accounts.filter((account) => account.accountType === 'customer').length);
    } catch { this.updateSource('users', 'error', null); }
  }

  private inPeriod(dateValue: string | undefined): boolean {
    if (!this.periodStart() && !this.periodEnd()) return true;
    if (!dateValue || !isDate(dateValue.slice(0, 10))) return false;
    const date = dateValue.slice(0, 10);
    return !((this.periodStart() && date < this.periodStart()) || (this.periodEnd() && date > this.periodEnd()));
  }

  private updateSource(key: SourceKey, state: SourceState, count: number | null): void {
    this.sources.update((rows) => rows.map((row) => row.key === key ? { ...row, state, count } : row));
  }

  private buildMonthRows(): MonthRow[] {
    const groups = new Map<string, MonthRow>();
    const add = (dateValue: string | undefined, field: 'ordersCreated' | 'rentalsStarting' | 'bookingsScheduled') => {
      if (!dateValue || !isDate(dateValue.slice(0, 10))) return;
      const date = dateValue.slice(0, 10);
      if ((this.periodStart() && date < this.periodStart()) || (this.periodEnd() && date > this.periodEnd())) return;
      const month = date.slice(0, 7);
      const row = groups.get(month) ?? { month, ordersCreated: 0, rentalsStarting: 0, bookingsScheduled: 0 };
      row[field] += 1; groups.set(month, row);
    };
    for (const order of this.orders()) add(order.createdAt, 'ordersCreated');
    for (const rental of this.rentals()) add(rental.startDate, 'rentalsStarting');
    for (const booking of this.bookings()) add(booking.date, 'bookingsScheduled');
    return [...groups.values()].sort((a, b) => a.month.localeCompare(b.month));
  }
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
