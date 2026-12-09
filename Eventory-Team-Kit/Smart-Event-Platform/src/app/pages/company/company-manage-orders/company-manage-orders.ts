import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSkeletonGrid } from '../../../shared/ui';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, firstValueFrom, from, map, mergeMap, of, scan, startWith, Subject, switchMap, timeout } from 'rxjs';
import { paymentLabel, belongsToCompany, orderStatuses, orderTransitions, type Order, type OrderStatus } from '../../../models/order';
import { CustomerProfilesApi, type StoredCustomerProfile } from '../../../services/customer-profiles-api';
import { OrdersApi } from '../../../services/orders-api';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { DeliveryTracking } from '../../../shared/delivery-tracking';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import type { Rental } from '../../../models/rental';
import { FulfillmentTimeline } from '../../../shared/fulfillment-timeline/fulfillment-timeline';
import { CommerceOrderReader } from '../../commerce/commerce-order-reader';
import { OrderPurchaseItems } from '../../commerce/order-purchase-items';
import { receiptFor, type ReceiptOrder } from '../../commerce/order-receipt';
import { CompanyOrderUpdates } from './company-order-updates';
import { CompanyRfqsPage } from '../../ai/b/rfq/company-rfqs';

const ammanDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit',
});
const actionLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirm order',
  shipped: 'Mark as shipped',
  delivered: 'Mark as delivered',
  cancelled: 'Cancel order',
  completed: 'Completed',
};

type CustomerContact = Pick<StoredCustomerProfile, 'firebaseUid' | 'name' | 'email' | 'phone'>;

type Listing = { kind: 'ready'; orders: Order[] }
  | { kind: 'no-company' | 'loading' | 'error' };

interface OrderRow {
  order: Order;
  date: number | null;
  day: string;
  receipt: ReceiptOrder | null;
  targets: readonly OrderStatus[];
}

@Component({
  selector: 'app-company-manage-orders',
  imports: [DatePipe, DecimalPipe, RouterLink, OrderStatusBadge, OrderPurchaseItems, FulfillmentTimeline, DeliveryTracking, StatusBadge, UiPageHeader, UiIcon, UiEmptyState, UiSkeletonGrid, CompanyRfqsPage, UiPager],
  templateUrl: './company-manage-orders.html',
  styleUrls: ['../dashboard.css', './company-manage-orders.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyManageOrders {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(OrdersApi);
  private readonly profiles = inject(CustomerProfilesApi);
  private readonly reader = inject(CommerceOrderReader);
  private readonly updates = inject(CompanyOrderUpdates);
  private readonly reload = new Subject<void>();
  private readonly company = this.route.data.pipe(
    map(data => data['companyId'] as string),
    distinctUntilChanged(),
  );

  protected readonly paymentLabel = paymentLabel;
  /** Brief 22 (with 18 inside it): customers' quote requests sit in a second tab, `?tab=quotes`. */
  private readonly router = inject(Router);
  protected readonly tab = toSignal(this.route.queryParamMap.pipe(
    map(params => params.get('tab') === 'quotes' ? 'quotes' as const : 'orders' as const),
  ), { initialValue: 'orders' as const });

  protected showTab(tab: 'orders' | 'quotes'): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'quotes' ? 'quotes' : null }, queryParamsHandling: 'merge' });
  }
  protected readonly companyId = toSignal(this.company, { initialValue: '' });
  protected readonly state = toSignal(combineLatest([this.company, this.reload.pipe(startWith(undefined))]).pipe(
    switchMap(([companyId]) => {
      if (!companyId) return of<Listing>({ kind: 'no-company' });
      return this.api.listByCompany(companyId).pipe(
        timeout(12_000),
        map(orders => ({
          kind: 'ready' as const,
          orders: [...new Map(orders.filter(order => validReference(order.id) && belongsToCompany(order, companyId))
            .map(order => [order.id, order])).values()],
        })),
        catchError(() => of({ kind: 'error' as const })),
        startWith({ kind: 'loading' as const }),
      );
    }),
  ), { initialValue: { kind: 'loading' } as Listing });
  protected readonly orders = linkedSignal(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.orders : [];
  });

  protected readonly customers = toSignal(toObservable(this.orders).pipe(
    map(orders => [...new Set(orders.map(order => order.customerId).filter(uid => typeof uid === 'string' && !!uid.trim()))].sort()),
    distinctUntilChanged((left, right) => left.length === right.length && left.every((uid, index) => uid === right[index])),
    switchMap(ids => from(ids).pipe(
      mergeMap(uid => this.profiles.find(uid).pipe(
        map(profile => profile && { firebaseUid: profile.firebaseUid, name: profile.name, email: profile.email, phone: profile.phone }),
        catchError(() => of(null)),
      ), 4),
      scan((profiles, profile) => profile ? new Map(profiles).set(profile.firebaseUid, profile) : profiles,
        new Map<string, CustomerContact>()),
      startWith(new Map<string, CustomerContact>()),
    )),
  ), { initialValue: new Map<string, CustomerContact>() });

  protected readonly images = signal(new Map<string, ReadonlyMap<string, string>>());
  protected readonly imageFallback = new Map<string, string>();
  protected readonly search = signal('');
  protected readonly status = signal('all');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly sort = signal('newest');
  protected readonly statusOptions = Object.entries(orderStatuses);
  protected readonly actionLabels = actionLabels;
  protected readonly pending = signal('');
  protected readonly cancelId = signal('');
  private readonly notification = signal<{ companyId: string; messages: string[]; tone: 'success' | 'error' } | null>(null);
  protected readonly feedback = computed(() => this.notification()?.companyId === this.companyId() ? this.notification() : null);

  /** Status tabs with counts (replaces the separate count tiles, rework 2026-12-09). */
  protected readonly statusTabs = computed(() => [
    { value: 'all', label: 'All', count: this.orders().length },
    ...this.statusOptions.map(([value, label]) => ({ value, label, count: this.orders().filter(order => order.status === value).length })),
  ]);
  private readonly rows = computed<OrderRow[]>(() => this.orders().map(order => {
    const timestamp = Date.parse(order.createdAt);
    const date = Number.isFinite(timestamp) ? timestamp : null;
    const receipt = receiptFor(order);
    return {
      order, date, day: date === null ? '' : ammanDate.format(new Date(date)), receipt,
      targets: receipt ? orderTransitions[order.status].filter(status => !order.delivery || status === 'confirmed' || status === 'cancelled') : [],
    };
  }));
  protected readonly badRange = computed(() => !!this.from() && !!this.to() && this.from() > this.to());
  protected readonly results = computed(() => {
    if (this.badRange()) return [];
    const search = this.search().trim().toLowerCase();
    const number = search.replace(/^#/, '');
    const status = this.status();
    const from = this.from();
    const to = this.to();
    const direction = this.sort() === 'oldest' ? 1 : -1;
    const profiles = this.customers();
    return this.rows().filter(row =>
      (status === 'all' || row.order.status === status)
      && (!from || (!!row.day && row.day >= from))
      && (!to || (!!row.day && row.day <= to))
      && (!search || (!!number && (search.startsWith('#') ? row.order.id.toLowerCase() === number : row.order.id.toLowerCase().includes(number)))
        || profiles.get(row.order.customerId)?.name.toLowerCase().includes(search)
        || row.order.items.some(item => typeof item?.productName === 'string' && item.productName.toLowerCase().includes(search))),
    ).sort((left, right) => {
      if (left.date === null && right.date !== null) return 1;
      if (right.date === null && left.date !== null) return -1;
      return direction * ((left.date ?? 0) - (right.date ?? 0)
        || left.order.id.localeCompare(right.order.id, undefined, { numeric: true }));
    });
  });

  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRows = pagedList(this.results, 10);

  protected refresh(): void {
    this.notification.set(null);
    this.cancelId.set('');
    this.reload.next();
  }

  protected reset(): void {
    this.search.set('');
    this.status.set('all');
    this.from.set('');
    this.to.set('');
    this.sort.set('newest');
  }

  protected async openDetails(open: boolean, row: OrderRow): Promise<void> {
    const id = row.order.id;
    const company = this.companyId();
    if (!open || !row.receipt || this.images().has(id) || !belongsToCompany(row.order, company)) return;

    this.images.update(images => new Map(images).set(id, this.imageFallback));
    try {
      const { images: photos } = await firstValueFrom(this.reader.enrich([row.receipt]));
      if (company === this.companyId()) this.images.update(images => new Map(images).set(id, photos));
    } catch {
      // Receipt snapshots remain available when optional enrichment fails.
    }
  }

  protected deliverySaved(record: Order | Rental): void {
    if ('items' in record && belongsToCompany(record, this.companyId())) {
      this.orders.update(orders => orders.map(order => order.id === record.id ? record : order));
    }
  }

  protected async change(row: OrderRow, target: OrderStatus): Promise<void> {
    const companyId = this.companyId();
    const id = row.order.id;
    if (this.pending() || !row.targets.includes(target) || !belongsToCompany(row.order, companyId)
      || (target === 'cancelled' && this.cancelId() !== id)) return;

    this.cancelId.set('');
    this.notification.set(null);
    this.pending.set(id);
    try {
      const result = await this.updates.change(companyId, id, row.order.status, target);
      if (companyId !== this.companyId()) return;

      this.notification.set({ companyId, messages: result.messages, tone: result.tone });
      const saved = result.order;
      if (saved === null) this.orders.update(orders => orders.filter(order => order.id !== id));
      else if (saved && belongsToCompany(saved, companyId)) {
        this.orders.update(orders => orders.map(order => order.id === id ? saved : order));
      }
    } finally {
      this.pending.set('');
    }
  }
}

function validReference(id: string): boolean {
  return typeof id === 'string' && /^[\w-]+$/.test(id);
}
