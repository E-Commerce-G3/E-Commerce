import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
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
    return this.request(() => this.http.post<Rental>(this.url(), rental));
  }

  /** Updates some fields (status, dates, ...). MockAPI merges the body into the record. */
  update(id: string, changes: Partial<NewRental>, expectedStatus?: RentalStatus): Observable<Rental> {
    const write = () => this.request(() => this.http.put<Rental>(this.url(id), changes));
    if (!expectedStatus) return write();
    return this.getById(id).pipe(switchMap((rental) => {
      if (rental?.status !== expectedStatus) {
        throw new Error('This rental changed. Refresh it before choosing another action.');
      }
      if (changes.dispatchedAt && rental.dispatchedAt) return of(rental);
      return write();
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
