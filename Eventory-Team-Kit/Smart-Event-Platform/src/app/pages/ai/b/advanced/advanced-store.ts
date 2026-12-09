// Storage for the advanced features' own data (brief 22 RFQs, 23 equipment units, 24 contracts). Agent B.
// These records belong to no teammate's resource, so they go in a new MockAPI project
// (`environment.api.advanced`). Until Ghaith creates it, records are kept in this browser's
// localStorage so the pages can be used and tested; the pages say so in a banner.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, map, of, throwError } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { emptyListOn404, exactMatches } from '../../../../services/mockapi';

export type AdvancedResource = 'rfqs' | 'contracts' | 'equipment-units';

export interface StoredRecord {
  id: string;
  createdAt: string;
}

const apiBase = String((environment.api as Record<string, string | undefined>)['advanced'] ?? '')
  .trim()
  .replace(/\/+$/, '');

/** True while the new MockAPI project doesn't exist: data stays in this browser only. */
export const ADVANCED_DATA_IS_LOCAL = !apiBase;

const localKey = (resource: AdvancedResource) => `eventory.advanced.${resource}`;

@Injectable({ providedIn: 'root' })
export class AdvancedStore {
  private readonly http = inject(HttpClient);

  list<T extends StoredRecord>(resource: AdvancedResource, filter: Partial<Record<keyof T, string>> = {}): Observable<T[]> {
    if (!apiBase) return defer(() => of(exactMatches(readLocal<T>(resource), filter)));
    return this.http
      .get<T[]>(`${apiBase}/${resource}`, { params: cleanParams(filter) })
      .pipe(emptyListOn404<T>(), map((rows) => exactMatches(Array.isArray(rows) ? rows : [], filter)));
  }

  get<T extends StoredRecord>(resource: AdvancedResource, id: string): Observable<T | null> {
    if (!apiBase) return defer(() => of(readLocal<T>(resource).find((r) => r.id === id) ?? null));
    return this.http.get<T>(`${apiBase}/${resource}/${encodeURIComponent(id)}`).pipe(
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
    return this.http.post<T>(`${apiBase}/${resource}`, record);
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
    return this.http.put<T>(`${apiBase}/${resource}/${encodeURIComponent(id)}`, changes);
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
