import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { from, map, type Observable } from 'rxjs';
import { BookingsApi } from '../../../services/bookings-api';
import { CateringApi } from '../../../services/catering-api';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';

type MetricKey =
  | 'users'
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
}

@Component({
  selector: 'app-admin-dashboard-home',
  imports: [RouterLink],
  templateUrl: './admin-dashboard-home.html',
  styleUrl: './admin-dashboard-home.css',
})
export class AdminDashboardHome {
  protected readonly metrics = signal<DashboardMetric[]>([
    {
      key: 'users',
      label: 'Users',
      source: 'Auth API · Abdallah',
      state: 'unavailable',
      value: null,
      note: 'The shared UsersApi does not yet expose a list-all operation.',
    },
    this.loadingMetric('companies', 'Companies', 'Companies API · Amani'),
    this.loadingMetric('products', 'Products', 'Products API · Saif'),
    this.loadingMetric('services', 'Services', 'Services API · Lujain'),
    this.loadingMetric('venues', 'Venues', 'Venues API · Lujain'),
    this.loadingMetric('catering', 'Catering', 'Catering API · Lujain'),
    this.loadingMetric('categories', 'Categories', 'Administration API · Ruaa'),
    this.loadingMetric('orders', 'Orders', 'Commerce API · Ahmad'),
    this.loadingMetric('rentals', 'Rentals', 'Rental API · Ghaith'),
    this.loadingMetric('bookings', 'Bookings', 'Booking & Events API · Abdallah'),
    {
      key: 'sales',
      label: 'Sales',
      source: 'Commerce API · Ahmad',
      state: 'unavailable',
      value: null,
      note: 'The team has not approved which order statuses count as sales.',
    },
  ]);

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
    companiesApi: CompaniesApi,
    productsApi: ProductsApi,
    servicesApi: ServicesApi,
    venuesApi: VenuesApi,
    cateringApi: CateringApi,
    categoryService: CategoryService,
    ordersApi: OrdersApi,
    rentalsApi: RentalsApi,
    bookingsApi: BookingsApi,
  ) {
    this.loadObservable('companies', companiesApi.getCompanies());
    this.loadObservable('products', productsApi.list());
    this.loadCatalog('services', servicesApi.isDemo, () => servicesApi.list());
    this.loadCatalog('venues', venuesApi.isDemo, () => venuesApi.list());
    this.loadCatalog('catering', cateringApi.isDemo, () => cateringApi.list());
    this.loadObservable('categories', categoryService.getCategories().pipe(
      map((categories) => categories.filter((category) => ['product', 'service'].includes(category.type))),
    ));
    this.loadObservable('orders', ordersApi.list());
    this.loadObservable('rentals', rentalsApi.list());
    this.loadPromise('bookings', bookingsApi.list());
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
