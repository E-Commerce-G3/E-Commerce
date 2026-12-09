import { UiEmptyState, UiIcon, UiPageHeader, UiSheet, UiSkeletonGrid, UiStat } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { Order } from '../../../models/order';
import { Rental } from '../../../models/rental';
import { OrdersApi } from '../../../services/orders-api';
import { RentalsApi } from '../../../services/rentals-api';

type TransactionType = 'orders' | 'rentals';
type LoadState = 'loading' | 'ready' | 'error';
const PAGE_SIZE = 10;

@Component({
  selector: 'app-admin-manage-orders-rentals',
  imports: [UiPageHeader, UiIcon, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid],
  templateUrl: './admin-manage-orders-rentals.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-orders-rentals.css'],
})
export class AdminManageOrdersRentals {
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);

  protected readonly transactionTypes = [
    { key: 'orders', label: 'Orders', description: 'Monitor purchase transactions across the marketplace.' },
    { key: 'rentals', label: 'Rentals', description: 'Monitor equipment rental transactions and their agreed dates.' },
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
  protected readonly page = signal(1);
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
      ? this.orders().flatMap((order) => order.items.map((item) => item.companyId).filter(Boolean))
      : this.rentals().map((rental) => rental.companyId).filter(Boolean),
  )].sort());
  protected readonly filteredOrders = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.orders().filter((order) => {
      const searchable = [order.id, order.customerId, order.eventId ?? '', ...order.items.flatMap((item) => [item.productId, item.productName, item.companyId])];
      return (!query || searchable.some((value) => value.toLowerCase().includes(query))) &&
        (!this.statusFilter() || String(order.status) === this.statusFilter()) &&
        (!this.companyFilter() || order.items.some((item) => item.companyId === this.companyFilter())) &&
        this.matchesDate(order.createdAt.slice(0, 10));
    });
  });
  protected readonly filteredRentals = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.rentals().filter((rental) => {
      const searchable = [rental.id, rental.customerId, rental.companyId, rental.productId, rental.eventId ?? ''];
      return (!query || searchable.some((value) => value.toLowerCase().includes(query))) &&
        (!this.statusFilter() || String(rental.status) === this.statusFilter()) &&
        (!this.companyFilter() || rental.companyId === this.companyFilter()) &&
        this.matchesDate(rental.startDate);
    });
  });
  protected readonly pagedOrders = computed(() => this.filteredOrders().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));
  protected readonly pagedRentals = computed(() => this.filteredRentals().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil((this.activeType() === 'orders' ? this.filteredOrders().length : this.filteredRentals().length) / PAGE_SIZE)));
  protected readonly visibleCount = computed(() => this.activeType() === 'orders' ? this.filteredOrders().length : this.filteredRentals().length);

  constructor() { this.loadOrders(); this.loadRentals(); }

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
    this.search.set(''); this.statusFilter.set(''); this.companyFilter.set(''); this.startDateFilter.set(''); this.endDateFilter.set(''); this.page.set(1);
  }
  protected updateSearch(value: string): void { this.search.set(value); this.page.set(1); }
  protected updateStatus(value: string): void { this.statusFilter.set(value); this.page.set(1); }
  protected updateCompany(value: string): void { this.companyFilter.set(value); this.page.set(1); }
  protected updateStartDate(value: string): void { this.startDateFilter.set(value); this.page.set(1); }
  protected updateEndDate(value: string): void { this.endDateFilter.set(value); this.page.set(1); }
  protected previousPage(): void { this.page.update((current) => Math.max(1, current - 1)); }
  protected nextPage(): void { this.page.update((current) => Math.min(this.pageCount(), current + 1)); }
  protected showOrder(order: Order): void { this.selectedOrder.set(order); }
  protected closeOrder(): void { this.selectedOrder.set(null); }
  protected showRental(rental: Rental): void { this.selectedRental.set(rental); }
  protected closeRental(): void { this.selectedRental.set(null); }
  protected orderItems(order: Order): string { return order.items.map((item) => `${item.productName} × ${item.quantity}`).join(', '); }
  protected orderCompanies(order: Order): string { return [...new Set(order.items.map((item) => item.companyId))].join(', '); }

  protected orderDetails(order: Order): string[] {
    return [
      `Order ID: ${order.id}`, `Customer ID: ${order.customerId}`, `Created at: ${order.createdAt}`,
      `Items: ${this.orderItems(order)}`, `Total: ${order.totalPrice} JOD`, `Payment method: ${order.payment.method}`,
      `Status: ${order.status}`, ...(order.eventId ? [`Event ID: ${order.eventId}`] : []),
      `Delivery address: ${[order.address.line1, order.address.line2, order.address.city].filter(Boolean).join(', ')}`,
    ];
  }

  protected rentalDetails(rental: Rental): string[] {
    return [
      `Rental ID: ${rental.id}`, `Customer ID: ${rental.customerId}`, `Company ID: ${rental.companyId}`,
      `Product ID: ${rental.productId}`, `Quantity: ${rental.quantity}`, `Start date: ${rental.startDate}`,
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
