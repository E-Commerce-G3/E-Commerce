import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { type Delivery, readDeliveryAddress } from '../models/delivery';
import { deliveryFeeFils } from './delivery-pricing';
import { NewRental, Rental, RentalFilter, RentalStatus } from '../models/rental';

/**
 * Data access for the Rental API (`rentals`), owned by Ghaith (P2).
 * Teammates read rentals through this service; don't copy rental data elsewhere.
 *
 * MockAPI notes:
 * - A list request whose filter matches nothing returns 404; this service returns [] instead.
 * - MockAPI filters match substrings (`productId=1` also matches `10`), so results are
 *   filtered again here by exact value.
 * - MockAPI is shared mock data: no locking, no real-time sync. Re-check availability
 *   right before creating or approving a rental.
 */
const companyTransitions: Record<RentalStatus, readonly RentalStatus[]> = {
  pending: ['approved', 'rejected'],
  approved: ['delivered', 'cancelled'],
  delivered: ['returned', 'returnedEarly'],
  rejected: [], returned: [], returnedEarly: [], cancelled: [],
};

@Injectable({ providedIn: 'root' })
export class RentalsApi {
  private readonly http = inject(HttpClient);

  /** Lists rentals, optionally filtered by customer, company and/or product (exact match). */
  list(filter: RentalFilter = {}): Observable<Rental[]> {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(filter)) {
      if (value) params[key] = value;
    }
    return this.request(() => this.http.get<Rental[]>(this.url(), { params, cache: 'no-store' })).pipe(
      map((rentals) =>
        rentals.filter((rental) =>
          Object.entries(params).every(([key, value]) => rental[key as keyof RentalFilter] === value),
        ),
      ),
      catchError((error) => (isNotFound(error) ? of([]) : throwError(() => error))),
    );
  }

  listByCustomer(customerId: string): Observable<Rental[]> {
    return this.list({ customerId });
  }

  listByCompany(companyId: string): Observable<Rental[]> {
    return this.list({ companyId });
  }

  listByProduct(productId: string): Observable<Rental[]> {
    return this.list({ productId });
  }

  /** Rentals linked to one of Abdallah's events (for Event Details). */
  listByEvent(eventId: string): Observable<Rental[]> {
    return this.list({ eventId });
  }

  /** Returns the rental, or null when the id doesn't exist. */
  getById(id: string): Observable<Rental | null> {
    return this.request(() => this.http.get<Rental>(this.url(id), { cache: 'no-store' })).pipe(
      catchError((error) => (isNotFound(error) ? of(null) : throwError(() => error))),
    );
  }

  create(rental: NewRental): Observable<Rental> {
    const delivery = rental.delivery;
    if (!delivery?.providerId?.trim() || !readDeliveryAddress(delivery.address) || delivery.status !== 'awaitingCompany'
      || delivery.rejected.length || !rental.checkoutRef || !rental.payment || rental.status !== 'pending'
      || Math.round(delivery.fee * 1000) !== deliveryFeeFils(Math.round(delivery.subtotal * 1000))
      || Math.round(rental.totalPrice * 1000) !== Math.round(delivery.subtotal * 1000) + Math.round(delivery.fee * 1000)) {
      return throwError(() => new Error('Review the rental delivery provider, address and fee.'));
    }
    return this.request(() => this.http.post<Rental>(this.url(), rental));
  }

  /** Updates some fields (status, dates, ...). MockAPI merges the body into the record. */
  update(id: string, changes: Partial<Pick<NewRental, 'status' | 'dispatchedAt' | 'deliveryDate' | 'returnDate' | 'totalPrice'>>,
    expectedStatus: RentalStatus, companyId: string): Observable<Rental> {
    return this.getById(id).pipe(switchMap((rental) => {
      if (rental?.status !== expectedStatus || rental.companyId !== companyId) {
        throw new Error('This rental changed. Refresh it before choosing another action.');
      }
      if (changes.status && !companyTransitions[rental.status]?.includes(changes.status)) {
        throw new Error('This rental status change is unavailable.');
      }
      if (changes.dispatchedAt && rental.dispatchedAt) return of(rental);
      if (rental.delivery && (changes.status === 'delivered' || changes.dispatchedAt
        || (changes.status === 'cancelled' && rental.delivery.status === 'shipped'))) {
        throw new Error('The assigned delivery provider manages shipping and delivery.');
      }
      const deliveryStatus = changes.status === 'approved' ? 'requested'
        : changes.status === 'rejected' || changes.status === 'cancelled' ? 'cancelled' : null;
      const delivery = rental.delivery && deliveryStatus ? { ...rental.delivery, status: deliveryStatus } : undefined;
      return this.request(() => this.http.put<Rental>(this.url(id), { ...changes, ...(delivery ? { delivery } : {}) }));
    }));
  }

  updateDelivery(id: string, change: (rental: Rental) => {
    delivery: Delivery;
    status?: RentalStatus;
    deliveryDate?: string;
    dispatchedAt?: string;
  }): Observable<Rental> {
    return this.getById(id).pipe(switchMap(rental => {
      if (!rental || rental.id !== id) throw new Error('This rental is unavailable.');
      return this.request(() => this.http.put<Rental>(this.url(id), change(rental)));
    }));
  }

  private url(id?: string): string {
    const base = environment.api.rentals.replace(/\/+$/, '');
    return id ? `${base}/rentals/${encodeURIComponent(id)}` : `${base}/rentals`;
  }

  /** Fails with a clear message instead of calling a relative URL when the base URL is empty. */
  private request<T>(send: () => Observable<T>): Observable<T> {
    if (!environment.api.rentals) {
      return throwError(
        () => new Error('Rental API is not configured: set environment.api.rentals.'),
      );
    }
    return send();
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 404;
}
