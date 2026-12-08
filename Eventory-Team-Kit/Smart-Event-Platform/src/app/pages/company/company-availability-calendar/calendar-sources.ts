// Read-only sources for the Availability Calendar (GHA-09). Owner: P2 Ghaith.
// Reads teammates' resources through their URLs only; never writes them:
//  - Lujain (P5): `services`, `venues`, `catering` and their `availableDates`.
//  - Abdallah (P3): bookings. Published as `{auth project}/booking-events` with
//    `recordType: 'booking'`, while docs/mockapi-resources.md says `{events}/bookings`
//    (mismatch reported to the team, not changed here).
// MockAPI `?field=` filters match substrings, so company ids are matched exactly here.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { emptyListOn404, notConfigured, resourceUrl } from '../../../services/mockapi';

export type ListingKind = 'service' | 'venue' | 'catering';

export interface Listing {
  kind: ListingKind;
  id: string;
  companyId: string;
  name: string;
  /** Dates the provider offers (`YYYY-MM-DD`); empty when the item has no availability data. */
  availableDates: string[];
}

export interface Booking {
  id: string;
  providerId: string;
  itemId: string;
  /** `service`, `venue` or `catering`; null when the record has none. Item ids repeat across
   * Lujain's three resources, so this tells which item a booking is for. */
  bookingType: ListingKind | null;
  date: string;
  status: string;
  guests: number | null;
}

/** Each source loads on its own, so one failing API doesn't hide the others. */
export interface SourceResult<T> {
  items: T[];
  failed: boolean;
}

const LISTING_KINDS: ListingKind[] = ['service', 'venue', 'catering'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const LISTING_SOURCES: { kind: ListingKind; key: 'services' | 'venuesCatering'; resource: string }[] = [
  { kind: 'service', key: 'services', resource: 'services' },
  { kind: 'venue', key: 'venuesCatering', resource: 'venues' },
  { kind: 'catering', key: 'venuesCatering', resource: 'catering' },
];

function toListing(kind: ListingKind, record: Record<string, unknown>): Listing {
  const dates = Array.isArray(record['availableDates']) ? record['availableDates'] : [];
  return {
    kind,
    id: String(record['id'] ?? ''),
    companyId: String(record['companyId'] ?? ''),
    name: String(record['name'] ?? `Item ${record['id']}`),
    availableDates: dates.filter((d): d is string => typeof d === 'string' && ISO_DATE.test(d)),
  };
}

function toBooking(record: Record<string, unknown>): Booking | null {
  const date = String(record['date'] ?? '');
  if (record['recordType'] !== 'booking' || !ISO_DATE.test(date)) return null;
  const guests = Number(record['guests']);
  return {
    id: String(record['id'] ?? ''),
    providerId: String(record['providerId'] ?? ''),
    itemId: String(record['itemId'] ?? ''),
    bookingType: LISTING_KINDS.find((k) => k === record['bookingType']) ?? null,
    date,
    status: String(record['status'] ?? ''),
    guests: Number.isFinite(guests) ? guests : null,
  };
}

@Injectable({ providedIn: 'root' })
export class CalendarSources {
  private readonly http = inject(HttpClient);

  /** The company's services, venues and catering; `failed` if any of the three couldn't load. */
  listings(companyId: string): Observable<SourceResult<Listing>> {
    return forkJoin(
      LISTING_SOURCES.map(({ kind, key, resource }) =>
        this.list(key, resource).pipe(
          map((records) => ({
            items: records.map((r) => toListing(kind, r)).filter((l) => l.companyId === companyId),
            failed: false,
          })),
          catchError(() => of({ items: [] as Listing[], failed: true })),
        ),
      ),
    ).pipe(
      map((results) => ({
        items: results.flatMap((r) => r.items),
        failed: results.some((r) => r.failed),
      })),
    );
  }

  /** Bookings made with this company (`providerId` = the company's id). */
  bookings(companyId: string): Observable<SourceResult<Booking>> {
    return this.list('events', 'booking-events').pipe(
      map((records) => ({
        items: records
          .map(toBooking)
          .filter((b): b is Booking => !!b && b.providerId === companyId),
        failed: false,
      })),
      catchError(() => of({ items: [] as Booking[], failed: true })),
    );
  }

  private list(
    key: 'services' | 'venuesCatering' | 'events',
    resource: string,
  ): Observable<Record<string, unknown>[]> {
    const url = resourceUrl(environment.api[key], resource);
    if (!url) return notConfigured(key);
    return this.http.get<Record<string, unknown>[]>(url).pipe(emptyListOn404());
  }
}
