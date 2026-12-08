import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { auditTime, combineLatest, concat, map, type Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { orderStatuses } from '../../../models/order';
import { OrderStatusBadge } from '../../../shared/order-status-badge/order-status-badge';
import { cartTestParams, getCartTestUid } from '../cart-identity';
import { CommerceOrderReader, type ReceiptDisplay, type ReceiptUnavailable } from '../commerce-order-reader';
import { OrderPurchaseItems } from '../order-purchase-items';
import type { ReceiptOrder } from '../order-receipt';

type DetailsState = ReceiptUnavailable | ({ kind: 'ready'; receipt: ReceiptOrder } & ReceiptDisplay);

@Component({
  selector: 'app-order-details',
  imports: [DatePipe, DecimalPipe, RouterLink, OrderStatusBadge, OrderPurchaseItems],
  templateUrl: './order-details.html',
  styleUrl: './order-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly reader = inject(CommerceOrderReader);
  private readonly retryRequested = new Subject<void>();
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly testParams = computed(() => cartTestParams(getCartTestUid(this.query().get('cartTestUid'))));
  protected readonly steps = ['pending', 'confirmed', 'shipped', 'delivered'] as const;
  protected readonly statuses = orderStatuses;
  protected readonly state = toSignal(
    combineLatest([this.route.paramMap, this.route.queryParamMap, this.retryRequested.pipe(startWith(undefined))]).pipe(
      auditTime(0),
      switchMap(([params, query]) => this.reader.read(params.get('id'), getCartTestUid(query.get('cartTestUid')))),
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
