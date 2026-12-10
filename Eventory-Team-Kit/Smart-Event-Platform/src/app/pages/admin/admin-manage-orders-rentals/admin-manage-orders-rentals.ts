import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import type { Company } from '../../../models/company';
import { Order, paymentLabel } from '../../../models/order';
import type { Product } from '../../../models/product';
import { Rental } from '../../../models/rental';
import { CompaniesApi } from '../../../services/companies-api';
import { OrdersApi } from '../../../services/orders-api';
import { ProductsApi } from '../../../services/products-api';
import { RentalsApi } from '../../../services/rentals-api';
import { formatDay } from '../../../services/product-availability';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
/** A raw status or type value for people: "returnedEarly" → "Returned early". */
const readable = (value: string) => (value ?? '').replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (c) => c.toUpperCase());


type TransactionType = 'orders' | 'rentals';
type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-admin-manage-orders-rentals',
  imports: [DatePipe, StatusBadge, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './admin-manage-orders-rentals.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-orders-rentals.css'],
})
export class AdminManageOrdersRentals {
  // Records whose company/provider/category no longer exists share one "Unknown" filter option.
  private companyKey(id: string): string { return this.companies().some((c) => c.id === id) ? id : 'unknown'; }
  protected readonly readable = readable;
  protected readonly formatDay = formatDay;
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  // Names instead of raw IDs (shared catalog data).
  private readonly companies = signal<Company[]>([]);
  private readonly products = signal<Product[]>([]);
  protected readonly paymentLabel = paymentLabel;

  protected readonly transactionTypes = [
    { key: 'orders', label: 'Orders', description: 'Purchases across the marketplace.' },
    { key: 'rentals', label: 'Rentals', description: 'Equipment rentals and their dates.' },
  ] as const;
  protected readonly activeType = signal<TransactionType>('orders');
  protected readonly orderState = signal<LoadState>('loading');
  protected readonly rentalState = signal<LoadState>('loading');
  protected readonly orders = signal<Order[]>([]);
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly search = signal('');
  protected readonly statusFilter = signal('');
  protected readonly companyFilter = signal('');
  protected readonly startDateFilter = signal('');
  protected readonly endDateFilter = signal('');
  protected readonly dateFilterError = computed(() => this.startDateFilter() && this.endDateFilter() && this.startDateFilter() > this.endDateFilter()
    ? 'Start date must be on or before the end date.' : '');
  protected readonly selectedOrder = signal<Order | null>(null);
  protected readonly selectedRental = signal<Rental | null>(null);

  protected readonly activeTransaction = computed(
    () => this.transactionTypes.find((type) => type.key === this.activeType()) ?? this.transactionTypes[0],
  );
  protected readonly state = computed(() => this.activeType() === 'orders' ? this.orderState() : this.rentalState());
  protected readonly orderStatuses = computed(() => [...new Set(this.orders().map((order) => String(order.status)))].sort());
  protected readonly rentalStatuses = computed(() => [...new Set(this.rentals().map((rental) => String(rental.status)))].sort());
  protected readonly companyOptions = computed(() => [...new Set(
    this.activeType() === 'orders'
      ? this.orders().flatMap((order) => order.items.map((item) => this.companyKey(item.companyId)))
      : this.rentals().map((rental) => this.companyKey(rental.companyId)),
  )].sort());
  protected readonly filteredOrders = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.orders().filter((order) => {
      const searchable = [order.id, order.customerId, order.eventId ?? '', ...order.items.flatMap((item) => [item.productId, item.productName, item.companyId])];
      return (!query || searchable.some((value) => value.toLowerCase().includes(query))) &&
        (!this.statusFilter() || String(order.status) === this.statusFilter()) &&
        (!this.companyFilter() || order.items.some((item) => this.companyKey(item.companyId) === this.companyFilter())) &&
        this.matchesDate(order.createdAt.slice(0, 10));
    });
  });
  protected readonly filteredRentals = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.rentals().filter((rental) => {
      const searchable = [rental.id, rental.customerId, rental.companyId, rental.productId, rental.eventId ?? ''];
      return (!query || searchable.some((value) => value.toLowerCase().includes(query))) &&
        (!this.statusFilter() || String(rental.status) === this.statusFilter()) &&
        (!this.companyFilter() || this.companyKey(rental.companyId) === this.companyFilter()) &&
        this.matchesDate(rental.startDate);
    });
  });
  /** Table paging (2026-12-09): shared pager per tab, back to page 1 when the filters change. */
  protected readonly pagedOrders = pagedList(this.filteredOrders, 10);
  protected readonly pagedRentals = pagedList(this.filteredRentals, 10);
  protected readonly visibleCount = computed(() => this.activeType() === 'orders' ? this.filteredOrders().length : this.filteredRentals().length);

  constructor() {
    inject(CompaniesApi).getCompanies().subscribe({ next: (list) => this.companies.set(list), error: () => undefined });
    inject(ProductsApi).list().subscribe({ next: (list) => this.products.set(list), error: () => undefined });
    this.loadOrders();
    this.loadRentals();
  }

  protected selectType(type: TransactionType): void {
    this.activeType.set(type); this.resetFilters();
  }

  protected loadOrders(): void {
    this.orderState.set('loading');
    this.ordersApi.list().subscribe({ next: (rows) => { this.orders.set(rows); this.orderState.set('ready'); }, error: () => this.orderState.set('error') });
  }

  protected loadRentals(): void {
    this.rentalState.set('loading');
    this.rentalsApi.list().subscribe({ next: (rows) => { this.rentals.set(rows); this.rentalState.set('ready'); }, error: () => this.rentalState.set('error') });
  }

  protected resetFilters(): void {
    this.search.set(''); this.statusFilter.set(''); this.companyFilter.set(''); this.startDateFilter.set(''); this.endDateFilter.set('');
  }
  protected updateSearch(value: string): void { this.search.set(value); }
  protected updateStatus(value: string): void { this.statusFilter.set(value); }
  protected updateCompany(value: string): void { this.companyFilter.set(value); }
  protected updateStartDate(value: string): void { this.startDateFilter.set(value); }
  protected updateEndDate(value: string): void { this.endDateFilter.set(value); }
  protected showOrder(order: Order): void { this.selectedOrder.set(order); }
  protected closeOrder(): void { this.selectedOrder.set(null); }
  protected showRental(rental: Rental): void { this.selectedRental.set(rental); }
  protected closeRental(): void { this.selectedRental.set(null); }
  protected orderItems(order: Order): string { return order.items.map((item) => `${item.productName} × ${item.quantity}`).join(', '); }
  protected orderCompanies(order: Order): string { return [...new Set(order.items.map((item) => this.companyName(item.companyId)))].join(', '); }
  protected companyName(id: string): string { return this.companies().find((company) => company.id === id)?.name || 'Unknown company'; }
  protected productName(id: string): string { return this.products().find((product) => product.id === id)?.name || 'Unknown product'; }

  protected orderDetails(order: Order): string[] {
    return [
      `Seller: ${this.orderCompanies(order)}`, `Created: ${new Date(order.createdAt).toLocaleString()}`,
      `Items: ${this.orderItems(order)}`, `Total: ${order.totalPrice} JOD`, `Payment: ${paymentLabel(order.payment.method)}`,
      `Status: ${order.status}`,
      `Delivery address: ${[order.address.line1, order.address.line2, order.address.city].filter(Boolean).join(', ')}`,
    ];
  }

  protected rentalDetails(rental: Rental): string[] {
    return [
      `Company: ${this.companyName(rental.companyId)}`,
      `Product: ${this.productName(rental.productId)}`, `Quantity: ${rental.quantity}`, `Start date: ${rental.startDate}`,
      `End date: ${rental.endDate}`, `Total: ${rental.totalPrice} JOD`, `Deposit: ${rental.deposit} JOD`,
      `Status: ${rental.status}`,
      ...(rental.deliveryDate ? [`Delivery date: ${rental.deliveryDate}`] : []),
      ...(rental.returnDate ? [`Return date: ${rental.returnDate}`] : []),
      ...(rental.eventId ? [`Event ID: ${rental.eventId}`] : []),
    ];
  }

  protected currentStatusOptions(): string[] { return this.activeType() === 'orders' ? this.orderStatuses() : this.rentalStatuses(); }

  private matchesDate(date: string): boolean {
    if (this.dateFilterError()) return false;
    return (!this.startDateFilter() || date >= this.startDateFilter()) && (!this.endDateFilter() || date <= this.endDateFilter());
  }
}
