import { UiEmptyState, UiIcon, UiSkeletonGrid, type IconName } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom, map, type Observable } from 'rxjs';
import type { Order } from '../../../models/order';
import type { Rental } from '../../../models/rental';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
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
  kind: 'order' | 'rental';
  /** What was bought or rented, never just the id. */
  title: string;
  reference: string;
  amount: number;
  status: string;
  createdAt: string;
}

const EMPTY_COUNTS: Record<CountKey, Figure> = {
  users: null, companies: null, products: null, services: null, venues: null, catering: null, categories: null,
};

// Page 51 · Admin Dashboard · Owner: P7 Ruaa. Rework 2026-12-10 (same layout as the delivery home): a navy
// summary banner with the four activity figures, what needs a decision as cards, recent activity named by
// item, the catalog summary and contact messages. Same data sources as before; no new requests.
@Component({
  selector: 'app-admin-dashboard-home',
  imports: [DatePipe, DecimalPipe, RouterLink, OrderStatusBadge, StatusBadge, UiIcon, UiEmptyState, UiSkeletonGrid],
  templateUrl: './admin-dashboard-home.html',
  styleUrls: ['../../company/dashboard.css', '../../company/dashboard-kit.css', '../admin-page.css', './admin-dashboard-home.css'],
})
export class AdminDashboardHome {
  private readonly auth = inject(AuthService);
  private readonly companiesApi = inject(CompaniesApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);
  private readonly categoryService = inject(CategoryService);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly contactMessages = inject(ContactMessageService);

  protected readonly now = new Date();
  protected readonly greeting = this.now.getHours() < 12 ? 'Good morning' : this.now.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  protected readonly firstName = computed(() => this.auth.profile()?.fullName?.trim().split(/\s+/)[0] ?? '');

  // Needs attention
  protected readonly pendingAccounts = signal<Figure>(null);
  protected readonly pendingOrders = signal<Figure>(null);
  protected readonly pendingRentals = signal<Figure>(null);
  protected readonly pendingBookings = signal<Figure>(null);
  // Activity figures
  protected readonly sales = signal<Figure>(null);
  protected readonly orders = signal<Figure>(null);
  protected readonly rentals = signal<Figure>(null);
  protected readonly bookings = signal<Figure>(null);
  // Catalog at a glance
  protected readonly counts = signal<Record<CountKey, Figure>>(EMPTY_COUNTS);
  protected readonly activity = signal<{ state: 'loading' | 'ready' | 'error'; entries: ActivityEntry[] }>({ state: 'loading', entries: [] });
  protected readonly messages = signal<{ state: 'loading' | 'ready' | 'error'; entries: ContactMessage[] }>({ state: 'loading', entries: [] });

  protected readonly attention = computed(() => [
    { label: 'Business applications', hint: 'Companies and providers waiting for approval', value: this.pendingAccounts(), link: '/admin/companies', icon: 'building' as IconName, cta: 'Review applications' },
    { label: 'Pending orders', hint: 'Waiting for the seller to confirm', value: this.pendingOrders(), link: '/admin/orders-rentals', icon: 'cart' as IconName, cta: 'Open orders' },
    { label: 'Pending rentals', hint: 'Waiting for the company to approve', value: this.pendingRentals(), link: '/admin/orders-rentals', icon: 'calendar' as IconName, cta: 'Open rentals' },
    { label: 'Pending bookings', hint: 'Waiting for the provider to approve', value: this.pendingBookings(), link: '/admin/bookings', icon: 'party' as IconName, cta: 'Open bookings' },
  ]);
  protected readonly attentionTotal = computed(() =>
    this.attention().reduce((sum, item) => sum + (typeof item.value === 'number' ? item.value : 0), 0),
  );

  /** One sentence for the banner: applications first, they need the admin's own decision. */
  protected readonly lead = computed(() => {
    const accounts = this.pendingAccounts();
    if (accounts === null) return 'Checking what needs your review…';
    const waiting = this.attentionTotal() - (typeof accounts === 'number' ? accounts : 0);
    const parts: string[] = [];
    if (accounts === 'error') parts.push("Business applications couldn't be checked");
    if (typeof accounts === 'number' && accounts) parts.push(`${accounts} business ${accounts === 1 ? 'application needs' : 'applications need'} your review`);
    if (waiting) parts.push(`${waiting} ${waiting === 1 ? 'request is' : 'requests are'} waiting on sellers and providers`);
    if (parts.length) return parts.join('. ') + '.';
    const unknown = this.attention().some((item) => item.value === 'error');
    return unknown ? "Some requests couldn't be checked. Refresh to try again." : 'Nothing needs your review right now.';
  });

  /** The banner's main button: the first thing with a count, else applications. */
  protected readonly primaryAction = computed(() => {
    const first = this.attention().find((item) => typeof item.value === 'number' && item.value > 0) ?? this.attention()[0];
    return { label: first.cta, link: first.link };
  });

  protected readonly figures = computed(() => [
    { label: 'Purchase sales', value: this.sales(), unit: 'JOD', note: 'Confirmed to completed orders', money: true },
    { label: 'Orders', value: this.orders(), unit: '', note: `${this.show(this.pendingOrders())} pending`, money: false },
    { label: 'Rentals', value: this.rentals(), unit: '', note: `${this.show(this.pendingRentals())} pending`, money: false },
    { label: 'Bookings', value: this.bookings(), unit: '', note: `${this.show(this.pendingBookings())} pending`, money: false },
  ]);

  protected readonly catalog = computed(() => {
    const c = this.counts();
    return [
      { label: 'Users', value: c.users, link: '/admin/users', icon: 'users' as IconName },
      { label: 'Companies', value: c.companies, link: '/admin/companies', icon: 'building' as IconName },
      { label: 'Products', value: c.products, link: '/admin/products', icon: 'box' as IconName },
      { label: 'Services', value: c.services, link: '/admin/services-venues', icon: 'briefcase' as IconName },
      { label: 'Venues', value: c.venues, link: '/admin/services-venues', icon: 'location' as IconName },
      { label: 'Catering', value: c.catering, link: '/admin/services-venues', icon: 'party' as IconName },
      { label: 'Categories', value: c.categories, link: '/admin/categories', icon: 'layers' as IconName },
    ];
  });

  /** One notice for the whole page instead of a source badge on every figure. */
  protected readonly anyFailed = computed(
    () =>
      [this.pendingAccounts(), this.orders(), this.rentals(), this.bookings()].includes('error') ||
      Object.values(this.counts()).includes('error'),
  );

  constructor() {
    this.load();
  }

  protected isNumber(value: Figure): value is number {
    return typeof value === 'number';
  }

  /** "…" while loading, "—" when the source failed. */
  protected show(value: Figure): string {
    return value === null ? '…' : value === 'error' ? '—' : String(value);
  }

  protected load(): void {
    for (const figure of [this.pendingAccounts, this.pendingOrders, this.pendingRentals, this.pendingBookings, this.sales, this.orders, this.rentals, this.bookings]) {
      figure.set(null);
    }
    this.counts.set(EMPTY_COUNTS);
    this.activity.set({ state: 'loading', entries: [] });
    this.messages.set({ state: 'loading', entries: [] });

    this.contactMessages.getContactMessages().subscribe({
      next: (entries) => this.messages.set({
        state: 'ready',
        entries: [...entries].sort((left, right) => (right.date ?? '').localeCompare(left.date ?? '')).slice(0, 10),
      }),
      error: () => this.messages.set({ state: 'error', entries: [] }),
    });
    this.loadCount('companies', this.companiesApi.getCompanies());
    this.loadCount('products', this.productsApi.list());
    this.loadCount('services', this.servicesApi.isDemo ? null : this.servicesApi.list());
    this.loadCount('venues', this.venuesApi.isDemo ? null : this.venuesApi.list());
    this.loadCount('catering', this.cateringApi.isDemo ? null : this.cateringApi.list());
    this.loadCount(
      'categories',
      this.categoryService.getCategories().pipe(map((all) => all.filter((c) => ['product', 'service'].includes(c.type)))),
    );
    void this.loadAccounts();
    void this.loadOrders();
    void this.loadBookings();
  }

  private async loadAccounts(): Promise<void> {
    try {
      const accounts = await this.auth.listAccounts();
      this.setCount('users', accounts.length);
      this.pendingAccounts.set(accounts.filter((a) => a.status === 'pending').length);
    } catch {
      this.setCount('users', 'error');
      this.pendingAccounts.set('error');
    }
  }

  /** Orders feed sales, the order count and activity; rentals feed their count and activity. */
  private async loadOrders(): Promise<void> {
    const [orders, rentals] = await Promise.allSettled([
      firstValueFrom(this.ordersApi.list()),
      firstValueFrom(this.rentalsApi.list()),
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

  private async loadBookings(): Promise<void> {
    try {
      const list = await this.bookingsApi.list();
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
  const items = order.items ?? [];
  const named = items.slice(0, 2).map((item) => `${item.productName} × ${item.quantity}`).join(', ');
  return {
    key: 'order-' + order.id,
    kind: 'order',
    title: (named + (items.length > 2 ? ` +${items.length - 2} more` : '')) || 'Order',
    reference: 'Order #' + order.id,
    amount: Number(order.totalPrice) || 0,
    status: order.status,
    createdAt: order.createdAt,
  };
}

function rentalEntry(rental: Rental): ActivityEntry {
  return {
    key: 'rental-' + rental.id,
    kind: 'rental',
    title: `${rental.productName || 'Rental'} × ${rental.quantity}`,
    reference: 'Rental #' + rental.id,
    amount: Number(rental.totalPrice) || 0,
    status: rental.status,
    createdAt: createdAtOf(rental) as string,
  };
}
