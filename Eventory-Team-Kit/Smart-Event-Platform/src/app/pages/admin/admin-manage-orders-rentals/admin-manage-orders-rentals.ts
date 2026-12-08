import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Order } from '../../../models/order';
import type { Rental } from '../../../models/rental';
import { OrdersApi } from '../../../services/orders-api';
import { RentalsApi } from '../../../services/rentals-api';

type TransactionType = 'orders' | 'rentals';
type LoadState = 'loading' | 'ready' | 'error';

/** One table row, whichever resource it came from. */
interface TransactionRow {
  id: string;
  customerId: string;
  companyIds: string[];
  status: string;
  cells: string[];
  /** Rentals only: ISO dates for the date filters. */
  startDate?: string;
  endDate?: string;
}

const jod = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });

// Page 57 — Manage Orders & Rentals. Owner: P7 Ruaa. Read-only monitoring.
// Orders come from Ahmad's OrdersApi and rentals from Ghaith's RentalsApi; each tab loads
// independently, so one failing service doesn't hide the other.
@Component({
  selector: 'app-admin-manage-orders-rentals',
  templateUrl: './admin-manage-orders-rentals.html',
  styleUrl: './admin-manage-orders-rentals.css',
})
export class AdminManageOrdersRentals {
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly transactionTypes = [
    {
      key: 'orders',
      label: 'Orders',
      resource: 'orders',
      description: 'Monitor purchase transactions across the marketplace.',
      columns: ['Order ID', 'Customer ID', 'Items', 'Total (JOD)', 'Status', 'Event ID'],
    },
    {
      key: 'rentals',
      label: 'Rentals',
      resource: 'rentals',
      description: 'Monitor equipment rental transactions and their agreed dates.',
      columns: [
        'Rental ID',
        'Customer ID',
        'Company ID',
        'Product ID',
        'Quantity',
        'Rental dates',
        'Total (JOD)',
        'Status',
      ],
    },
  ] as const;

  protected readonly activeType = signal<TransactionType>('orders');
  protected readonly activeTransaction = computed(
    () => this.transactionTypes.find((type) => type.key === this.activeType()) ?? this.transactionTypes[0],
  );

  protected readonly state = signal<Record<TransactionType, LoadState>>({ orders: 'loading', rentals: 'loading' });
  private readonly rows = signal<Record<TransactionType, TransactionRow[]>>({ orders: [], rentals: [] });

  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly company = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');

  protected readonly activeRows = computed(() => this.rows()[this.activeType()]);
  protected readonly statuses = computed(() => [...new Set(this.activeRows().map((r) => r.status))].sort());
  protected readonly companies = computed(() =>
    [...new Set(this.activeRows().flatMap((r) => r.companyIds))].filter(Boolean).sort(),
  );
  protected readonly shown = computed(() => {
    const query = this.search().trim().toLowerCase();
    const [status, company, from, to] = [this.status(), this.company(), this.from(), this.to()];
    return this.activeRows().filter(
      (r) =>
        (!query || r.id.toLowerCase().includes(query) || r.customerId.toLowerCase().includes(query)) &&
        (!status || r.status === status) &&
        (!company || r.companyIds.includes(company)) &&
        // Rentals overlapping the chosen period.
        (!from || !r.endDate || r.endDate >= from) &&
        (!to || !r.startDate || r.startDate <= to),
    );
  });
  protected readonly counts = computed(() => ({
    orders: this.rows().orders.length,
    rentals: this.rows().rentals.length,
  }));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set({ orders: 'loading', rentals: 'loading' });
    this.ordersApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (orders) => this.setRows('orders', orders.map(orderRow)),
        error: () => this.setState('orders', 'error'),
      });
    this.rentalsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rentals) => this.setRows('rentals', rentals.map(rentalRow)),
        error: () => this.setState('rentals', 'error'),
      });
  }

  protected selectType(type: TransactionType): void {
    this.activeType.set(type);
    this.reset();
  }

  protected reset(): void {
    this.search.set('');
    this.status.set('');
    this.company.set('');
    this.from.set('');
    this.to.set('');
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  private setRows(type: TransactionType, rows: TransactionRow[]): void {
    this.rows.update((all) => ({ ...all, [type]: rows }));
    this.setState(type, 'ready');
  }

  private setState(type: TransactionType, state: LoadState): void {
    this.state.update((all) => ({ ...all, [type]: state }));
  }
}

function orderRow(order: Order): TransactionRow {
  const items = Array.isArray(order.items) ? order.items : [];
  return {
    id: order.id,
    customerId: order.customerId,
    companyIds: [...new Set(items.map((item) => item?.companyId).filter(Boolean))],
    status: order.status,
    cells: [
      order.id,
      order.customerId,
      String(items.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0)),
      jod.format(Number(order.totalPrice) || 0),
      order.status,
      order.eventId || '—',
    ],
  };
}

function rentalRow(rental: Rental): TransactionRow {
  return {
    id: rental.id,
    customerId: rental.customerId,
    companyIds: [rental.companyId],
    status: rental.status,
    startDate: rental.startDate,
    endDate: rental.endDate,
    cells: [
      rental.id,
      rental.customerId,
      rental.companyId,
      rental.productId,
      String(rental.quantity),
      `${rental.startDate} → ${rental.endDate}`,
      jod.format(Number(rental.totalPrice) || 0),
      rental.status,
    ],
  };
}
