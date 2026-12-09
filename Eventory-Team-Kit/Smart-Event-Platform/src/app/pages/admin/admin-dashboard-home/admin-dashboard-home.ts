import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid, UiStat, type IconName } from '../../../shared/ui';
import { Component, computed, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom, map, type Observable } from 'rxjs';
import type { Order } from '../../../models/order';
import type { Rental } from '../../../models/rental';
import { AuthService } from '../../../services/auth';
import { purchaseRevenue } from '../../../services/commerce-reporting';
import { BookingsApi } from '../../../services/bookings-api';
import { CateringApi } from '../../../services/catering-api';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { ContactMessageService } from '../../../services/contact-messages-api';
import type { ContactMessage } from '../../../models/contact-message';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';

/** A figure is a number once loaded, null while loading and 'error' when its source failed. */
type Figure = number | null | 'error';

type CountKey = 'users' | 'companies' | 'products' | 'services' | 'venues' | 'catering' | 'categories';

interface ActivityEntry {
  key: string;
  label: string;
  detail: string;
  createdAt: string;
}

// Page 51 · Admin Dashboard · Owner: P7 Ruaa. Reworked 2026-12-09 (Eventory theme): what needs a
// decision first, then four activity KPIs, recent activity and one compact catalog summary.
// Same data sources as before; no new requests.
@Component({
  selector: 'app-admin-dashboard-home',
  imports: [DatePipe, DecimalPipe, RouterLink, UiPageHeader, UiIcon, UiStat, UiEmptyState, UiSkeletonGrid],
  templateUrl: './admin-dashboard-home.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', './admin-dashboard-home.css'],
})
export class AdminDashboardHome {
  // Needs attention
  protected readonly pendingAccounts = signal<Figure>(null);
  protected readonly pendingOrders = signal<Figure>(null);
  protected readonly pendingRentals = signal<Figure>(null);
  protected readonly pendingBookings = signal<Figure>(null);
  // Activity KPIs
  protected readonly sales = signal<Figure>(null);
  protected readonly orders = signal<Figure>(null);
  protected readonly rentals = signal<Figure>(null);
  protected readonly bookings = signal<Figure>(null);
  // Catalog at a glance
  protected readonly counts = signal<Record<CountKey, Figure>>({
    users: null, companies: null, products: null, services: null, venues: null, catering: null, categories: null,
  });
  protected readonly activity = signal<{ state: 'loading' | 'ready' | 'error'; entries: ActivityEntry[] }>({
    state: 'loading',
    entries: [],
  });
  protected readonly messages = signal<{ state: 'loading' | 'ready' | 'error'; entries: ContactMessage[] }>({ state: 'loading', entries: [] });

  protected readonly attention = computed(() => [
    { label: 'Business applications', hint: 'Companies and providers waiting for approval', value: this.pendingAccounts(), link: '/admin/companies', icon: 'building' as IconName },
    { label: 'Pending orders', hint: 'Waiting for the seller to confirm', value: this.pendingOrders(), link: '/admin/orders-rentals', icon: 'cart' as IconName },
    { label: 'Pending rentals', hint: 'Waiting for the company to approve', value: this.pendingRentals(), link: '/admin/orders-rentals', icon: 'calendar' as IconName },
    { label: 'Pending bookings', hint: 'Waiting for the provider to approve', value: this.pendingBookings(), link: '/admin/bookings', icon: 'party' as IconName },
  ]);

  protected readonly catalog = computed(() => {
    const c = this.counts();
    return [
      { label: 'Users', value: c.users, link: '/admin/users' },
      { label: 'Companies', value: c.companies, link: '/admin/companies' },
      { label: 'Products', value: c.products, link: '/admin/products' },
      { label: 'Services', value: c.services, link: '/admin/services-venues' },
      { label: 'Venues', value: c.venues, link: '/admin/services-venues' },
      { label: 'Catering', value: c.catering, link: '/admin/services-venues' },
      { label: 'Categories', value: c.categories, link: '/admin/categories' },
    ];
  });

  /** One notice for the whole page instead of a source badge on every tile. */
  protected readonly anyFailed = computed(
    () =>
      [this.pendingAccounts(), this.orders(), this.rentals(), this.bookings()].includes('error') ||
      Object.values(this.counts()).includes('error'),
  );

  constructor(
    authService: AuthService,
    companiesApi: CompaniesApi,
    productsApi: ProductsApi,
    servicesApi: ServicesApi,
    venuesApi: VenuesApi,
    cateringApi: CateringApi,
    categoryService: CategoryService,
    ordersApi: OrdersApi,
    rentalsApi: RentalsApi,
    bookingsApi: BookingsApi,
    contactMessages: ContactMessageService,
  ) {
    contactMessages.getContactMessages().subscribe({
      next: (entries) => this.messages.set({
        state: 'ready',
        entries: [...entries].sort((left, right) => (right.date ?? '').localeCompare(left.date ?? '')).slice(0, 10),
      }),
      error: () => this.messages.set({ state: 'error', entries: [] }),
    });
    this.loadCount('companies', companiesApi.getCompanies());
    this.loadCount('products', productsApi.list());
    this.loadCount('services', servicesApi.isDemo ? null : servicesApi.list());
    this.loadCount('venues', venuesApi.isDemo ? null : venuesApi.list());
    this.loadCount('catering', cateringApi.isDemo ? null : cateringApi.list());
    this.loadCount(
      'categories',
      categoryService.getCategories().pipe(map((all) => all.filter((c) => ['product', 'service'].includes(c.type)))),
    );
    void this.loadAccounts(authService);
    void this.loadOrders(ordersApi, rentalsApi);
    void this.loadBookings(bookingsApi);
  }

  protected isNumber(value: Figure): value is number {
    return typeof value === 'number';
  }

  private async loadAccounts(authService: AuthService): Promise<void> {
    try {
      const accounts = await authService.listAccounts();
      this.setCount('users', accounts.length);
      this.pendingAccounts.set(accounts.filter((a) => a.status === 'pending').length);
    } catch {
      this.setCount('users', 'error');
      this.pendingAccounts.set('error');
    }
  }

  /** Orders feed sales, the order count and activity; rentals feed their count and activity. */
  private async loadOrders(ordersApi: OrdersApi, rentalsApi: RentalsApi): Promise<void> {
    const [orders, rentals] = await Promise.allSettled([
      firstValueFrom(ordersApi.list()),
      firstValueFrom(rentalsApi.list()),
    ]);
    const entries: ActivityEntry[] = [];
    if (orders.status === 'fulfilled') {
      this.orders.set(orders.value.length);
      this.pendingOrders.set(orders.value.filter((o) => o.status === 'pending').length);
      this.sales.set(purchaseRevenue(orders.value));
      entries.push(...orders.value.filter((o) => isDate(o.createdAt)).map(orderEntry));
    } else {
      this.orders.set('error');
      this.pendingOrders.set('error');
      this.sales.set('error');
    }
    if (rentals.status === 'fulfilled') {
      this.rentals.set(rentals.value.length);
      this.pendingRentals.set(rentals.value.filter((r) => r.status === 'pending').length);
      entries.push(...rentals.value.filter((r) => isDate(createdAtOf(r))).map(rentalEntry));
    } else {
      this.rentals.set('error');
      this.pendingRentals.set('error');
    }
    entries.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    this.activity.set({
      state: orders.status === 'rejected' && rentals.status === 'rejected' ? 'error' : 'ready',
      entries: entries.slice(0, 6),
    });
  }

  private async loadBookings(bookingsApi: BookingsApi): Promise<void> {
    try {
      const list = await bookingsApi.list();
      this.bookings.set(list.length);
      this.pendingBookings.set(list.filter((b) => b.status === 'pending').length);
    } catch {
      this.bookings.set('error');
      this.pendingBookings.set('error');
    }
  }

  /** A null request means the API isn't configured; it shows as a dash like a failed one. */
  private loadCount<T>(key: CountKey, request: Observable<T[]> | null): void {
    if (!request) {
      this.setCount(key, 'error');
      return;
    }
    request.subscribe({
      next: (records) => this.setCount(key, records.length),
      error: () => this.setCount(key, 'error'),
    });
  }

  private setCount(key: CountKey, value: Figure): void {
    this.counts.update((counts) => ({ ...counts, [key]: value }));
  }
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function createdAtOf(rental: Rental): unknown {
  return (rental as { createdAt?: unknown }).createdAt;
}

function orderEntry(order: Order): ActivityEntry {
  return {
    key: 'order-' + order.id,
    label: 'Order #' + order.id,
    detail: order.status + ' · ' + order.totalPrice + ' JOD',
    createdAt: order.createdAt,
  };
}

function rentalEntry(rental: Rental): ActivityEntry {
  return {
    key: 'rental-' + rental.id,
    label: 'Rental #' + rental.id,
    detail: rental.status,
    createdAt: createdAtOf(rental) as string,
  };
}
