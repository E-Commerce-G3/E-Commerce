import { Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom, from, map, type Observable } from 'rxjs';
import type { Order } from '../../../models/order';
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

type MetricKey =
  | 'users'
  | 'approvals'
  | 'companies'
  | 'products'
  | 'services'
  | 'venues'
  | 'catering'
  | 'categories'
  | 'orders'
  | 'rentals'
  | 'bookings'
  | 'sales';
type MetricState = 'loading' | 'ready' | 'error' | 'unavailable';

interface DashboardMetric {
  key: MetricKey;
  label: string;
  source: string;
  state: MetricState;
  value: number | null;
  note: string;
  unit?: string;
}

interface ActivityEntry {
  key: string;
  label: string;
  detail: string;
  createdAt: string;
  route: string;
}

@Component({
  selector: 'app-admin-dashboard-home',
  imports: [DatePipe, RouterLink],
  templateUrl: './admin-dashboard-home.html',
  styleUrls: ['./admin-dashboard-home.css', './admin-dashboard-activity.css'],
})
export class AdminDashboardHome {
  protected readonly metrics = signal<DashboardMetric[]>([
    this.loadingMetric('users', 'Users', 'Firebase accounts · Abdallah'),
    this.loadingMetric('approvals', 'Pending approvals', 'Firebase accounts · Abdallah'),
    this.loadingMetric('companies', 'Companies', 'Companies API · Amani'),
    this.loadingMetric('products', 'Products', 'Products API · Saif'),
    this.loadingMetric('services', 'Services', 'Services API · Lujain'),
    this.loadingMetric('venues', 'Venues', 'Venues API · Lujain'),
    this.loadingMetric('catering', 'Catering', 'Catering API · Lujain'),
    this.loadingMetric('categories', 'Categories', 'Administration API · Ruaa'),
    this.loadingMetric('orders', 'Orders', 'Commerce API · Ahmad'),
    this.loadingMetric('rentals', 'Rentals', 'Rental API · Ghaith'),
    this.loadingMetric('bookings', 'Bookings', 'Booking & Events API · Abdallah'),
    { ...this.loadingMetric('sales', 'Purchase sales', 'Commerce API · Ahmad'), unit: 'JOD' },
  ]);

  protected readonly activity = signal<{ state: MetricState; entries: ActivityEntry[] }>({
    state: 'loading',
    entries: [],
  });
  protected readonly messages = signal<{ state: MetricState; entries: ContactMessage[] }>({ state: 'loading', entries: [] });

  protected readonly quickLinks = [
    { label: 'Manage Categories', route: '/admin/categories', initials: 'CA' },
    { label: 'Manage Users', route: '/admin/users', initials: 'US' },
    { label: 'Manage Companies', route: '/admin/companies', initials: 'CO' },
    { label: 'Manage Products', route: '/admin/products', initials: 'PR' },
    { label: 'Services & Venues', route: '/admin/services-venues', initials: 'SV' },
    { label: 'Orders & Rentals', route: '/admin/orders-rentals', initials: 'OR' },
    { label: 'Manage Bookings', route: '/admin/bookings', initials: 'BK' },
    { label: 'Reports', route: '/admin/reports', initials: 'RE' },
  ] as const;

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
    this.loadObservable('companies', companiesApi.getCompanies());
    this.loadObservable('products', productsApi.list());
    this.loadCatalog('services', servicesApi.isDemo, () => servicesApi.list());
    this.loadCatalog('venues', venuesApi.isDemo, () => venuesApi.list());
    this.loadCatalog('catering', cateringApi.isDemo, () => cateringApi.list());
    this.loadObservable('categories', categoryService.getCategories().pipe(
      map((categories) => categories.filter((category) => ['product', 'service'].includes(category.type))),
    ));
    void this.loadAccounts(authService);
    void this.loadOrders(ordersApi, rentalsApi);
    this.loadPromise('bookings', bookingsApi.list());
  }

  private async loadAccounts(authService: AuthService): Promise<void> {
    try {
      const accounts = await authService.listAccounts();
      this.setMetric('users', { state: 'ready', value: accounts.length, note: '' });
      this.setMetric('approvals', {
        state: 'ready',
        value: accounts.filter((account) => account.status === 'pending').length,
        note: '',
      });
    } catch {
      const failed = { state: 'error' as const, value: null, note: 'Firebase accounts could not be read with this session.' };
      this.setMetric('users', failed);
      this.setMetric('approvals', failed);
    }
  }

  /** Orders feed the order count, sales and activity; rentals feed their count and activity. */
  private async loadOrders(ordersApi: OrdersApi, rentalsApi: RentalsApi): Promise<void> {
    const [orders, rentals] = await Promise.allSettled([
      firstValueFrom(ordersApi.list()),
      firstValueFrom(rentalsApi.list()),
    ]);
    const failed = {
      state: 'error' as const,
      value: null,
      note: 'The source API could not be reached. Retry by reopening the dashboard.',
    };
    if (orders.status === 'fulfilled') {
      this.setMetric('orders', { state: 'ready', value: orders.value.length, note: '' });
      this.setMetric('sales', {
        state: 'ready',
        value: purchaseRevenue(orders.value),
        note: 'Confirmed, shipped, delivered and completed orders. Pending and cancelled count zero.',
      });
    } else {
      this.setMetric('orders', failed);
      this.setMetric('sales', failed);
    }
    if (rentals.status === 'fulfilled') {
      this.setMetric('rentals', { state: 'ready', value: rentals.value.length, note: '' });
    } else {
      this.setMetric('rentals', failed);
    }

    const entries: ActivityEntry[] = [];
    if (orders.status === 'fulfilled') entries.push(...orders.value.filter(hasDate).map(orderEntry));
    if (rentals.status === 'fulfilled') {
      for (const rental of rentals.value) {
        const createdAt = (rental as { createdAt?: unknown }).createdAt;
        if (typeof createdAt === 'string' && Number.isFinite(Date.parse(createdAt))) {
          entries.push({
            key: 'rental-' + rental.id,
            label: 'Rental #' + rental.id,
            detail: rental.status,
            createdAt,
            route: '/admin/orders-rentals',
          });
        }
      }
    }
    entries.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
    this.activity.set({
      state: orders.status === 'rejected' && rentals.status === 'rejected' ? 'error' : 'ready',
      entries: entries.slice(0, 6),
    });
  }

  private loadCatalog<T extends { id: string; companyId: string; name: string }>(
    key: MetricKey,
    isDemo: boolean,
    request: () => Observable<T[]>,
  ): void {
    if (isDemo) {
      this.setMetric(key, {
        state: 'unavailable',
        value: null,
        note: 'This API would return demo examples because its base URL is empty.',
      });
      return;
    }
    this.loadObservable(key, request());
  }

  private loadObservable<T>(key: MetricKey, request: Observable<T[]>): void {
    request.subscribe({
      next: (records) => this.setMetric(key, { state: 'ready', value: records.length, note: '' }),
      error: () =>
        this.setMetric(key, {
          state: 'error',
          value: null,
          note: 'The source API could not be reached. Retry by reopening the dashboard.',
        }),
    });
  }

  private loadPromise<T>(key: MetricKey, request: Promise<T[]>): void {
    void from(request).subscribe({
      next: (records) => this.setMetric(key, { state: 'ready', value: records.length, note: '' }),
      error: () =>
        this.setMetric(key, {
          state: 'error',
          value: null,
          note: 'The source API could not be reached. Retry by reopening the dashboard.',
        }),
    });
  }

  private loadingMetric(key: MetricKey, label: string, source: string): DashboardMetric {
    return { key, label, source, state: 'loading', value: null, note: '' };
  }

  private setMetric(key: MetricKey, change: Pick<DashboardMetric, 'state' | 'value' | 'note'>): void {
    this.metrics.update((metrics) =>
      metrics.map((metric) => (metric.key === key ? { ...metric, ...change } : metric)),
    );
  }
}

function hasDate(order: Order): boolean {
  return typeof order.createdAt === 'string' && Number.isFinite(Date.parse(order.createdAt));
}

function orderEntry(order: Order): ActivityEntry {
  return {
    key: 'order-' + order.id,
    label: 'Order #' + order.id,
    detail: order.status + ' · ' + order.totalPrice + ' JOD',
    createdAt: order.createdAt,
    route: '/admin/orders-rentals',
  };
}
