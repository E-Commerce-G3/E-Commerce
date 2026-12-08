import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { auditTime, combineLatest, startWith, Subject, switchMap } from 'rxjs';
import { cartTestParams, getCartTestUid } from '../cart-identity';
import { ConfirmationData, type ConfirmationState } from './confirmation-data';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';

@Component({
  selector: 'app-order-confirmation',
  imports: [DatePipe, DecimalPipe, RouterLink, OrderStatusBadge],
  templateUrl: './order-confirmation.html',
  styleUrl: './order-confirmation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderConfirmation {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(ConfirmationData);
  private readonly retryRequested = new Subject<void>();
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly testParams = computed(() => cartTestParams(getCartTestUid(this.query().get('cartTestUid'))));
  protected readonly cartNeedsReview = computed(() => this.query().get('cartReview') === '1');
  protected readonly failedImages = signal(new Set<string>());
  protected readonly state = toSignal(
    combineLatest([this.route.paramMap, this.route.queryParamMap, this.retryRequested.pipe(startWith(undefined))]).pipe(
      auditTime(0),
      switchMap(([params, query]) => this.data.load(
        params.get('id'), getCartTestUid(query.get('cartTestUid')), query.getAll('orderIds'),
      )),
    ),
    { initialValue: { kind: 'loading' } as ConfirmationState },
  );

  protected readonly cancelledCount = computed(() => {
    const view = this.state();
    return view.kind === 'ready' ? view.orders.filter(receipt => receipt.order.status === 'cancelled').length : 0;
  });

  protected retry(): void {
    this.failedImages.set(new Set());
    this.retryRequested.next();
  }

  protected hideImage(url: string): void {
    this.failedImages.update(urls => new Set(urls).add(url));
  }
}
