import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, concat, forkJoin, map, type Observable, of, startWith, switchMap, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { Order } from '../../../models/order';
import { EmptyCommerceRecordError } from '../../../services/commerce-api';
import { OrdersApi } from '../../../services/orders-api';
import { CommerceCatalog } from '../commerce-catalog';
import { receiptFor, receiptTotals, type ReceiptOrder } from './confirmation-receipt';

interface ConfirmationView {
  kind: 'ready';
  orders: ReceiptOrder[];
  totals: NonNullable<ReturnType<typeof receiptTotals>>;
  images: ReadonlyMap<string, string>;
  sellers: ReadonlyMap<string, string>;
  missingLinks: boolean;
  partial: boolean;
  relatedLoadFailed: boolean;
}

export type ConfirmationState = ConfirmationView | {
  kind: 'signed-out' | 'loading' | 'not-found' | 'inaccessible' | 'invalid' | 'error';
};

@Injectable({ providedIn: 'root' })
export class ConfirmationData {
  private readonly api = inject(OrdersApi);
  private readonly catalog = inject(CommerceCatalog);
  private readonly http = inject(HttpClient);

  load(id: string | null, customerId: string, requested: string[]): Observable<ConfirmationState> {
    if (!customerId) return of({ kind: 'signed-out' });
    if (!id || !/^[\w-]+$/.test(id)) return of({ kind: 'not-found' });

    return this.api.getById(id).pipe(
      timeout(12_000),
      switchMap((order): Observable<ConfirmationState> => {
        if (order.customerId !== customerId) return of({ kind: 'inaccessible' });
        if (order.id !== id) return of({ kind: 'not-found' });
        const anchor = receiptFor(order);
        if (!anchor) return of({ kind: 'invalid' });

        return this.relatedOrders(order).pipe(
          switchMap(({ siblings, relatedLoadFailed }): Observable<ConfirmationState> => {
            const orders = [anchor];
            const ids = new Set([id]);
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
            return concat(of(view), this.enrich(view));
          }),
        );
      }),
      catchError((error: unknown): Observable<ConfirmationState> => {
        if (error instanceof EmptyCommerceRecordError) return of({ kind: 'invalid' });
        if (error instanceof HttpErrorResponse) {
          if (error.status === 404) return of({ kind: 'not-found' });
          if (error.status === 401 || error.status === 403) return of({ kind: 'inaccessible' });
        }
        return of({ kind: 'error' });
      }),
      startWith({ kind: 'loading' as const }),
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

  private enrich(view: ConfirmationView): Observable<ConfirmationView> {
    const productIds = new Set(view.orders.flatMap(receipt => receipt.lines.map(line => line.item.productId)));
    const companyIds = new Set(view.orders.map(receipt => receipt.companyId));
    const companyBase = environment.api.companies.trim().replace(/\/+$/, '');

    const images = optionalMap(productIds, id => this.catalog.getProduct(id).pipe(
      map(product => product?.id === id && Array.isArray(product.images)
        ? product.images.find(url => typeof url === 'string' && /^https?:\/\//i.test(url))
        : undefined),
    ));
    const sellers = optionalMap(companyBase ? companyIds : [], id =>
      this.http.get<{ id: string; name?: string }>(`${companyBase}/companies/${encodeURIComponent(id)}`).pipe(
        map(company => company?.id === id && typeof company.name === 'string' ? company.name.trim() : undefined),
      ),
    );

    return forkJoin({ images, sellers }).pipe(map(maps => ({ ...view, ...maps })));
  }
}

function optionalMap(ids: Iterable<string>, lookup: (id: string) => Observable<string | undefined>) {
  const reads = [...ids].map(id => lookup(id).pipe(
    timeout(5_000),
    catchError(() => of(undefined)),
    map(value => [id, value] as const),
  ));
  return reads.length ? forkJoin(reads).pipe(
    map(entries => new Map(entries.filter((entry): entry is readonly [string, string] => !!entry[1]))),
  ) : of(new Map<string, string>());
}
