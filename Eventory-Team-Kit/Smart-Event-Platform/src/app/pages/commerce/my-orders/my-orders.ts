import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, map, type Observable, of, startWith, Subject, switchMap, timeout } from 'rxjs';
import type { DeliveryStatus } from '../../../models/delivery';
import { paymentLabel, orderStatuses, type Order, type OrderStatus } from '../../../models/order';
import { OrdersApi } from '../../../services/orders-api';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { CommerceSellers } from '../commerce-sellers';


interface HistoryOrder {
  id: string;
  date: number | null;
  products: { name: string; quantity: number | null }[];
  seller: string | null;
  status: OrderStatus | null;
  deliveryStatus?: DeliveryStatus;
  total: number | null;
  payment: string | null;
}

type History =
  | { kind: 'ready'; orders: HistoryOrder[]; skipped: number }
  | { kind: 'signed-out' | 'loading' | 'error' };

import { MoneyPipe } from '../../../shared/i18n/locale';

import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-my-orders',
  imports: [DatePipe, RouterLink, OrderStatusBadge, StatusBadge, MoneyPipe, UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid, UiPager],
  templateUrl: './my-orders.html',
  styleUrls: ['../../account/account.css', './my-orders.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyOrders {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(OrdersApi);
  private readonly sellers = inject(CommerceSellers);
  private readonly retries = new Subject<void>();
  private readonly customer = this.route.data.pipe(
    map(data => data['customerId'] as string),
    distinctUntilChanged(),
  );
  protected readonly history = toSignal(
    combineLatest([this.customer, this.retries.pipe(startWith(undefined))]).pipe(
      switchMap(([customerId]): Observable<History> => {
        if (!customerId) return of({ kind: 'signed-out' });
        return this.api.listByCustomer(customerId).pipe(
          timeout(12_000),
          map(orders => toHistory(orders, customerId)),
          catchError(() => of({ kind: 'error' as const })),
          startWith({ kind: 'loading' as const }),
        );
      }),
    ),
    { initialValue: { kind: 'loading' } as History },
  );

  protected readonly search = signal('');
  protected readonly status = signal<OrderStatus | 'all'>('all');
  protected readonly sort = signal<'newest' | 'oldest'>('newest');
  protected readonly statusOptions = Object.entries(orderStatuses);
  /** Status tabs with counts (rework 2026-12-09, replaces the status dropdown). */
  protected readonly statusTabs = computed(() => {
    const history = this.history();
    const orders = history.kind === 'ready' ? history.orders : [];
    return [
      { value: 'all', label: 'All', count: orders.length },
      ...this.statusOptions.map(([value, label]) => ({ value, label, count: orders.filter(order => order.status === value).length })),
    ];
  });
  protected readonly filtersActive = computed(() =>
    !!this.search().trim() || this.status() !== 'all' || this.sort() !== 'newest',
  );
  protected readonly results = computed(() => {
    const history = this.history();
    if (history.kind !== 'ready') return [];

    const query = this.search().trim().toLocaleLowerCase();
    const orderNumber = query.replace(/^#/, '');
    const status = this.status();
    const direction = this.sort() === 'oldest' ? 1 : -1;
    return history.orders.filter(order => {
      if (status !== 'all' && order.status !== status) return false;
      return !query || (!!orderNumber && order.id.toLocaleLowerCase().includes(orderNumber))
        || order.products.some(product => product.name.toLocaleLowerCase().includes(query));
    }).sort((left, right) => {
      if (left.date === null && right.date !== null) return 1;
      if (right.date === null && left.date !== null) return -1;
      return direction * ((left.date ?? 0) - (right.date ?? 0)
        || left.id.localeCompare(right.id, undefined, { numeric: true }));
    });
  });
  /** Paging (2026-12-09): shared pager, 8 orders a page, back to page 1 when the list changes. */
  protected readonly pagedOrders = pagedList(this.results, 8);
  protected readonly sellerNames = toSignal(
    toObservable(this.pagedOrders.items).pipe(switchMap(orders =>
      this.sellers.readNames(orders.flatMap(order => order.seller === null ? [] : [order.seller])),
    )),
    { initialValue: new Map<string, string>() },
  );

  protected previewProducts(order: HistoryOrder): HistoryOrder['products'] {
    const preview = order.products.slice(0, 3);
    const query = this.search().trim().toLocaleLowerCase();
    if (!query || preview.length < 3 || preview.some(product => product.name.toLocaleLowerCase().includes(query))) {
      return preview;
    }

    const matchingProduct = order.products.find(product => product.name.toLocaleLowerCase().includes(query));
    return matchingProduct ? [...preview.slice(0, 2), matchingProduct] : preview;
  }

  protected retry(): void {
    this.retries.next();
  }

  protected changeStatus(value: string): void {
    this.status.set(Object.hasOwn(orderStatuses, value) ? value as OrderStatus : 'all');
  }

  protected changeSort(value: string): void {
    this.sort.set(value === 'oldest' ? 'oldest' : 'newest');
  }

  protected reset(): void {
    this.search.set('');
    this.status.set('all');
    this.sort.set('newest');
  }
}

function toHistory(records: Order[], customerId: string): History {
  const orders = new Map<string, HistoryOrder>();
  let skipped = 0;
  for (const record of records) {
    if (record?.customerId !== customerId) continue;
    if (typeof record.id !== 'string' || !/^[\w-]+$/.test(record.id)) {
      skipped++;
      continue;
    }
    if (orders.has(record.id)) continue;

    const date = typeof record.createdAt === 'string' ? Date.parse(record.createdAt) : NaN;
    const items = Array.isArray(record.items) ? record.items : [];
    const companyIds = new Set(items.flatMap(item => typeof item?.companyId === 'string' && item.companyId.trim()
      ? [item.companyId] : []));
    orders.set(record.id, {
      id: record.id,
      date: Number.isFinite(date) ? date : null,
      products: items.flatMap(item => typeof item?.productName === 'string' && item.productName.trim()
        ? [{ name: item.productName, quantity: Number.isSafeInteger(item.quantity) && item.quantity > 0 ? item.quantity : null }]
        : []),
      seller: companyIds.size === 1 ? [...companyIds][0] : null,
      deliveryStatus: record.delivery?.status,
      status: Object.hasOwn(orderStatuses, record.status) ? record.status : null,
      total: Number.isFinite(record.totalPrice) && record.totalPrice >= 0 ? record.totalPrice : null,
      payment: record.payment?.method === 'mockCard' || record.payment?.method === 'cashOnDelivery'
        || record.payment?.method === 'stripeSandbox' ? paymentLabel(record.payment.method) : null,
    });
  }
  return { kind: 'ready', orders: [...orders.values()], skipped };
}
