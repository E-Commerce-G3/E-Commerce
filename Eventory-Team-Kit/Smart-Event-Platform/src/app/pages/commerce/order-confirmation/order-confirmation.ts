import { paymentLabel } from '../../../models/order';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { auditTime, combineLatest, startWith, Subject, switchMap } from 'rxjs';
import { OrderPurchaseItems } from '../order-purchase-items';
import { ConfirmationData, type ConfirmationState } from './confirmation-data';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';

import { MoneyPipe } from '../../../shared/i18n/locale';

import { UiEmptyState, UiIcon, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-order-confirmation',
  imports: [DatePipe, RouterLink, OrderStatusBadge, OrderPurchaseItems, MoneyPipe, UiEmptyState, UiIcon, UiSkeletonGrid],
  templateUrl: './order-confirmation.html',
  styleUrls: ['../order-pages.css', './order-confirmation.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderConfirmation {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(ConfirmationData);
  private readonly retryRequested = new Subject<void>();
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly paymentLabel = paymentLabel;
  protected readonly cartNeedsReview = computed(() => this.query().get('cartReview') === '1');
  protected readonly state = toSignal(
    combineLatest([this.route.paramMap, this.route.queryParamMap, this.route.data, this.retryRequested.pipe(startWith(undefined))]).pipe(
      auditTime(0),
      switchMap(([params, query, data]) => this.data.load(
        params.get('id'), data['customerId'] as string, query.getAll('orderIds'),
      )),
    ),
    { initialValue: { kind: 'loading' } as ConfirmationState },
  );

  protected readonly cancelledCount = computed(() => {
    const view = this.state();
    return view.kind === 'ready' ? view.orders.filter(receipt => receipt.order.status === 'cancelled').length : 0;
  });

  protected retry(): void {
    this.retryRequested.next();
  }
}
