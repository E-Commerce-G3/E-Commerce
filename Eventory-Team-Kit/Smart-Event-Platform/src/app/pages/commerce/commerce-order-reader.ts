import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, type Observable, of, startWith, timeout } from 'rxjs';
import { EmptyCommerceRecordError } from '../../services/commerce-api';
import { OrdersApi } from '../../services/orders-api';
import { CommerceCatalog } from './commerce-catalog';
import { CommerceSellers } from './commerce-sellers';
import { receiptFor, type ReceiptOrder } from './order-receipt';

export interface ReceiptUnavailable {
  kind: 'signed-out' | 'loading' | 'not-found' | 'inaccessible' | 'invalid' | 'error';
}

export interface ReceiptDisplay {
  images: ReadonlyMap<string, string>;
  sellers: ReadonlyMap<string, string>;
}

@Injectable({ providedIn: 'root' })
export class CommerceOrderReader {
  private readonly api = inject(OrdersApi);
  private readonly catalog = inject(CommerceCatalog);
  private readonly companies = inject(CommerceSellers);

  read(id: string | null, customerId: string): Observable<{ kind: 'ready'; receipt: ReceiptOrder } | ReceiptUnavailable> {
    if (!customerId) return of({ kind: 'signed-out' });
    if (!id || !/^[\w-]+$/.test(id)) return of({ kind: 'not-found' });

    return this.api.getById(id).pipe(
      timeout(12_000),
      map((order): { kind: 'ready'; receipt: ReceiptOrder } | ReceiptUnavailable => {
        if (order.customerId !== customerId) return { kind: 'inaccessible' };
        if (order.id !== id) return { kind: 'not-found' };
        const receipt = receiptFor(order);
        return receipt ? { kind: 'ready', receipt } : { kind: 'invalid' };
      }),
      catchError((error: unknown): Observable<ReceiptUnavailable> => {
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

  enrich(orders: ReceiptOrder[]): Observable<ReceiptDisplay> {
    const productIds = new Set(orders.flatMap(receipt => receipt.lines.map(line => line.item.productId)));
    const companyIds = orders.map(receipt => receipt.companyId);
    const reads = [...productIds].map(id => this.catalog.getProduct(id).pipe(
      map(product => product?.id === id && Array.isArray(product.images)
        ? product.images.find(url => typeof url === 'string' && /^https?:\/\//i.test(url))
        : undefined),
      timeout(5_000),
      catchError(() => of(undefined)),
      map(url => [id, url] as const),
    ));
    const images = reads.length ? forkJoin(reads).pipe(
      map(entries => new Map(entries.filter((entry): entry is readonly [string, string] => !!entry[1]))),
    ) : of(new Map<string, string>());

    return forkJoin({ images, sellers: this.companies.readNames(companyIds) });
  }
}
