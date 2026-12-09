import { Injectable, inject } from '@angular/core';
import { catchError, concat, map, type Observable, of, switchMap, timeout } from 'rxjs';
import type { Order } from '../../../models/order';
import { OrdersApi } from '../../../services/orders-api';
import { CommerceOrderReader, type ReceiptDisplay, type ReceiptUnavailable } from '../commerce-order-reader';
import { receiptFor, receiptTotals, type ReceiptOrder } from '../order-receipt';

interface ConfirmationView extends ReceiptDisplay {
  kind: 'ready';
  orders: ReceiptOrder[];
  totals: NonNullable<ReturnType<typeof receiptTotals>>;
  missingLinks: boolean;
  partial: boolean;
  relatedLoadFailed: boolean;
}

export type ConfirmationState = ConfirmationView | ReceiptUnavailable;

@Injectable({ providedIn: 'root' })
export class ConfirmationData {
  private readonly api = inject(OrdersApi);
  private readonly reader = inject(CommerceOrderReader);

  load(id: string | null, customerId: string, requested: string[]): Observable<ConfirmationState> {
    return this.reader.read(id, customerId).pipe(
      switchMap((state): Observable<ConfirmationState> => {
        if (state.kind !== 'ready') return of(state);
        const anchor = state.receipt;

        return this.relatedOrders(anchor.order).pipe(
          switchMap(({ siblings, relatedLoadFailed }): Observable<ConfirmationState> => {
            const orders = [anchor];
            const ids = new Set([anchor.order.id]);
            for (const sibling of siblings) {
              if (ids.has(sibling.id)) continue;
              ids.add(sibling.id);
              const receipt = receiptFor(sibling);
              if (receipt) orders.push(receipt);
            }
            const displayed = new Set(orders.map(receipt => receipt.order.id));
            const missingLinks = requested.some(requestedId => !displayed.has(requestedId));
            const totals = receiptTotals(orders);
            if (!totals) return of({ kind: 'invalid' });

            const view: ConfirmationView = {
              kind: 'ready', orders, totals, missingLinks, relatedLoadFailed,
              partial: relatedLoadFailed || displayed.size < ids.size,
              images: new Map(), sellers: new Map(),
            };
            return concat(of(view), this.reader.enrich(orders).pipe(map(display => ({ ...view, ...display }))));
          }),
        );
      }),
    );
  }

  private relatedOrders(anchor: Order) {
    const checkoutRef = anchor.checkoutRef;
    if (typeof checkoutRef !== 'string' || !checkoutRef.trim()) {
      return of({ siblings: [], relatedLoadFailed: false });
    }
    return this.api.listByCheckout(anchor.customerId, checkoutRef).pipe(
      timeout(12_000),
      map(orders => ({
        siblings: orders.filter(order => order.customerId === anchor.customerId
          && order.checkoutRef === checkoutRef && typeof order.id === 'string' && order.id.trim()),
        relatedLoadFailed: false,
      })),
      catchError(() => of({ siblings: [], relatedLoadFailed: true })),
    );
  }
}
