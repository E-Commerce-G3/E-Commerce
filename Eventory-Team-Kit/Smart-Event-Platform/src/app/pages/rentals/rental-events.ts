// The signed-in customer's events, so a rental can be linked to one (`rentals.eventId`).
// Owner of this adapter: P2 Ghaith. Read-only: Abdallah (P3) owns events.
// Abdallah publishes events and bookings together in `{events}/booking-events`; event records
// have `recordType: 'event'`. MockAPI filters match substrings, so the customer is matched exactly.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { emptyListOn404, notConfigured, resourceUrl } from '../../services/mockapi';

export interface CustomerEvent {
  id: string;
  name: string;
  /** `YYYY-MM-DD`, or empty when the record has no valid date. */
  date: string;
}

@Injectable({ providedIn: 'root' })
export class RentalEvents {
  private readonly http = inject(HttpClient);

  /** The customer's events, soonest first. */
  forCustomer(customerId: string): Observable<CustomerEvent[]> {
    const url = resourceUrl(environment.api.events, 'booking-events');
    if (!url) return notConfigured('events');
    return this.http.get<Record<string, unknown>[]>(url).pipe(
      emptyListOn404(),
      map((records) =>
        records
          .filter((r) => r['recordType'] === 'event' && r['customerId'] === customerId)
          .map((r) => {
            const date = String(r['date'] ?? '');
            return {
              id: String(r['id'] ?? ''),
              name: String(r['name'] ?? '').trim() || `Event ${r['id']}`,
              date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
            };
          })
          .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')),
      ),
    );
  }
}
