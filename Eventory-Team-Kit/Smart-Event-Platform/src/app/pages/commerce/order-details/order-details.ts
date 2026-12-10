import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { auditTime, combineLatest, concat, distinctUntilChanged, exhaustMap, filter, map, type Observable, of, startWith, Subject, switchMap, takeWhile, timer } from 'rxjs';
import { paymentLabel } from '../../../models/order';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { DeliveryTracking } from '../../../shared/delivery-tracking';
import { FulfillmentTimeline } from '../../../shared/fulfillment-timeline/fulfillment-timeline';
import { AuthService } from '../../../services/auth';
import { CommerceOrderReader, type ReceiptDisplay, type ReceiptUnavailable } from '../commerce-order-reader';
import { OrderPurchaseItems } from '../order-purchase-items';
import type { ReceiptOrder } from '../order-receipt';

type DetailsState = ReceiptUnavailable | ({ kind: 'ready'; receipt: ReceiptOrder } & ReceiptDisplay);
const deliveryFinished = (receipt: ReceiptOrder) => ['delivered', 'completed', 'cancelled'].includes(receipt.order.status);

import { MoneyPipe } from '../../../shared/i18n/locale';

import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-order-details',
  imports: [DatePipe, RouterLink, OrderStatusBadge, OrderPurchaseItems, FulfillmentTimeline, DeliveryTracking, MoneyPipe, UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid],
  templateUrl: './order-details.html',
  styleUrls: ['../order-pages.css', './order-details.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly reader = inject(CommerceOrderReader);
  private readonly auth = inject(AuthService);
  private readonly retryRequested = new Subject<void>();

  protected readonly paymentLabel = paymentLabel;
  protected readonly state = toSignal(
    combineLatest([this.route.paramMap, this.route.data, this.retryRequested.pipe(startWith(undefined))]).pipe(
      auditTime(0),
      switchMap(([params, data]) => {
        const customerId = data['customerId'] as string;
        const read = this.reader.read(params.get('id'), customerId);
        return read.pipe(switchMap((selection) => {
          if (selection.kind !== 'ready' || deliveryFinished(selection.receipt)) return of(selection);
          return concat(of(selection), timer(15_000, 15_000).pipe(
            filter(() => document.visibilityState === 'visible' && this.auth.currentUid() === customerId),
            exhaustMap(() => read.pipe(filter((latest) => latest.kind === 'ready'))),
            takeWhile((latest) => !deliveryFinished(latest.receipt), true),
          )).pipe(distinctUntilChanged((a, b) => a.receipt.order.status === b.receipt.order.status
            && a.receipt.order.delivery?.status === b.receipt.order.delivery?.status
            && a.receipt.order.delivery?.providerId === b.receipt.order.delivery?.providerId));
        }));
      }),
      switchMap((selection): Observable<DetailsState> => {
        if (selection.kind !== 'ready') return of(selection);
        const view: DetailsState = { ...selection, images: new Map(), sellers: new Map() };
        return concat(of(view), this.reader.enrich([selection.receipt]).pipe(map(display => ({ ...view, ...display }))));
      }),
    ),
    { initialValue: { kind: 'loading' } as DetailsState },
  );

  protected readonly eventReference = computed(() => {
    const state = this.state();
    return state.kind === 'ready' && typeof state.receipt.order.eventId === 'string'
      ? state.receipt.order.eventId.trim()
      : '';
  });

  protected retry(): void {
    this.retryRequested.next();
  }
}
