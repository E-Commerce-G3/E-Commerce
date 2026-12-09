import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { auditTime, combineLatest, concat, map, type Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { paymentLabel, orderStatuses } from '../../../models/order';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { CommerceOrderReader, type ReceiptDisplay, type ReceiptUnavailable } from '../commerce-order-reader';
import { OrderPurchaseItems } from '../order-purchase-items';
import type { ReceiptOrder } from '../order-receipt';

type DetailsState = ReceiptUnavailable | ({ kind: 'ready'; receipt: ReceiptOrder } & ReceiptDisplay);

import { MoneyPipe } from '../../../shared/i18n/locale';

import { UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid, UiSteps } from '../../../shared/ui';

@Component({
  selector: 'app-order-details',
  imports: [DatePipe, RouterLink, OrderStatusBadge, OrderPurchaseItems, MoneyPipe, UiEmptyState, UiIcon, UiPageHeader, UiSkeletonGrid, UiSteps],
  templateUrl: './order-details.html',
  styleUrls: ['../order-pages.css', './order-details.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly reader = inject(CommerceOrderReader);
  private readonly retryRequested = new Subject<void>();

  protected readonly paymentLabel = paymentLabel;
  protected readonly steps = ['pending', 'confirmed', 'shipped', 'delivered'] as const;
  protected readonly statuses = orderStatuses;
  /** Redesign v2 (view only): step labels for the shared progress steps. */
  protected readonly stepLabels = this.steps.map((step) => this.statuses[step]);
  protected readonly state = toSignal(
    combineLatest([this.route.paramMap, this.route.data, this.retryRequested.pipe(startWith(undefined))]).pipe(
      auditTime(0),
      switchMap(([params, data]) => this.reader.read(params.get('id'), data['customerId'] as string)),
      switchMap((selection): Observable<DetailsState> => {
        if (selection.kind !== 'ready') return of(selection);
        const view: DetailsState = { ...selection, images: new Map(), sellers: new Map() };
        return concat(of(view), this.reader.enrich([selection.receipt]).pipe(map(display => ({ ...view, ...display }))));
      }),
    ),
    { initialValue: { kind: 'loading' } as DetailsState },
  );

  protected readonly stepIndex = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? this.steps.findIndex(step => step === state.receipt.order.status) : -1;
  });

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
