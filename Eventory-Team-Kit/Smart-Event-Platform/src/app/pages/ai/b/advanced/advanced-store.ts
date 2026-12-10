// Storage for the advanced features' own data (brief 22 RFQs, 23 equipment units, 24 contracts,
// 26 team plans, 28 alert read state). Agent B.
// These records belong to no teammate's resource, so they live in Ghaith's "Advanced" MockAPI project
// (`environment.api.advanced`). The free plan allows few resources, so every kind shares one
// resource, `/advanced`, told apart by `recordType` (`rfq`, `contract`, `equipment-unit`, `event-team`,
// `alert-state`), like the team's `/booking-events`. Pages use the resource names below.
// With no base URL, records are kept in this browser's localStorage and the pages say so in a banner.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, map, of, throwError } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { emptyListOn404, exactMatches } from '../../../../services/mockapi';

/** RFQs (22), contracts (24), equipment units (23), team plans (26) and per-customer alert read state (28). */
export type AdvancedResource = 'rfqs' | 'contracts' | 'equipment-units' | 'event-teams' | 'alert-states';

export interface StoredRecord {
  id: string;
  createdAt: string;
}

const apiBase = String((environment.api as Record<string, string | undefined>)['advanced'] ?? '')
  .trim()
  .replace(/\/+$/, '');

/** True while no MockAPI base URL is set: data stays in this browser only. */
export const ADVANCED_DATA_IS_LOCAL = !apiBase;

/** The one shared MockAPI resource, and the `recordType` each page-level resource maps to. */
const remoteUrl = `${apiBase}/advanced`;
const RECORD_TYPES: Record<AdvancedResource, string> = {
  rfqs: 'rfq',
  contracts: 'contract',
  'equipment-units': 'equipment-unit',
  'event-teams': 'event-team',
  'alert-states': 'alert-state',
};

function isType(record: unknown, resource: AdvancedResource): boolean {
  return !!record && typeof record === 'object' && (record as { recordType?: unknown }).recordType === RECORD_TYPES[resource];
}

const localKey = (resource: AdvancedResource) => `eventory.advanced.${resource}`;

@Injectable({ providedIn: 'root' })
export class AdvancedStore {
  private readonly http = inject(HttpClient);

  list<T extends StoredRecord>(resource: AdvancedResource, filter: Partial<Record<keyof T, string>> = {}): Observable<T[]> {
    if (!apiBase) return defer(() => of(exactMatches(readLocal<T>(resource), filter)));
    return this.http
      .get<T[]>(remoteUrl, { params: cleanParams({ ...filter, recordType: RECORD_TYPES[resource] }) })
      .pipe(
        emptyListOn404<T>(),
        // MockAPI filters by substring, so the exact record type and filter values are checked here.
        map((rows) => exactMatches((Array.isArray(rows) ? rows : []).filter((r) => isType(r, resource)), filter)),
      );
  }

  get<T extends StoredRecord>(resource: AdvancedResource, id: string): Observable<T | null> {
    if (!apiBase) return defer(() => of(readLocal<T>(resource).find((r) => r.id === id) ?? null));
    // The three kinds share one id sequence: an id of another kind is "not found" here.
    return this.http.get<T>(`${remoteUrl}/${encodeURIComponent(id)}`).pipe(
      map((record) => (isType(record, resource) ? record : null)),
      catchError((error: unknown) =>
        error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error),
      ),
    );
  }

  create<T extends StoredRecord>(resource: AdvancedResource, body: Omit<T, 'id' | 'createdAt'>): Observable<T> {
    const record = { ...body, createdAt: new Date().toISOString() };
    if (!apiBase) {
      return defer(() => {
        const rows = readLocal<T>(resource);
        const id = String(rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1);
        const saved = { ...record, id } as T;
        writeLocal(resource, [...rows, saved]);
        return of(saved);
      });
    }
    return this.http.post<T>(remoteUrl, { ...record, recordType: RECORD_TYPES[resource] });
  }

  update<T extends StoredRecord>(resource: AdvancedResource, id: string, changes: Partial<T>): Observable<T> {
    if (!apiBase) {
      return defer(() => {
        const rows = readLocal<T>(resource);
        const index = rows.findIndex((r) => r.id === id);
        if (index < 0) throw new Error('This record no longer exists.');
        const saved = { ...rows[index], ...changes, id } as T;
        rows[index] = saved;
        writeLocal(resource, rows);
        return of(saved);
      });
    }
    // PUT (MockAPI CORS blocks PATCH) keeps the fields that aren't sent; the record type can't change.
    return this.http.put<T>(`${remoteUrl}/${encodeURIComponent(id)}`, { ...changes, recordType: RECORD_TYPES[resource] });
  }
}

function readLocal<T>(resource: AdvancedResource): T[] {
  try {
    const rows = JSON.parse(localStorage.getItem(localKey(resource)) ?? '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function writeLocal(resource: AdvancedResource, rows: unknown[]): void {
  localStorage.setItem(localKey(resource), JSON.stringify(rows));
}

function cleanParams(filter: object): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filter).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)]),
  );
}
