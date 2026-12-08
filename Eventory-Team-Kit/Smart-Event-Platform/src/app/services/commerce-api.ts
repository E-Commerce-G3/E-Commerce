import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, defer, map, of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

type CommerceResource = 'carts' | 'orders';

export function commerceUrl(resource: CommerceResource, id?: string): string {
  const baseUrl = environment.api.commerce.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('Configure environment.api.commerce before using the Commerce API.');
  }
  if (id !== undefined && !id.trim()) {
    throw new Error('A Commerce record ID is required.');
  }
  return id === undefined ? `${baseUrl}/${resource}` : `${baseUrl}/${resource}/${encodeURIComponent(id)}`;
}

export function listCommerceRecords<T extends { items: unknown[]; customerId: string; eventId?: string | null }>(
  http: HttpClient,
  resource: CommerceResource,
  filter?: { field: 'customerId' | 'eventId'; value: string },
) {
  return defer(() => {
    if (!filter) {
      return http.get<T[]>(commerceUrl(resource), { cache: 'no-store' });
    }

    return http.get<T[]>(commerceUrl(resource), { cache: 'no-store', params: { [filter.field]: filter.value } }).pipe(
      catchError((error: unknown) =>
        error instanceof HttpErrorResponse && error.status === 404
          ? of([])
          : throwError(() => error),
      ),
      map(records => records.filter(record => record?.[filter.field] === filter.value)),
    );
  }).pipe(map(records => records.filter(hasCommerceItems)));
}

function hasCommerceItems(record: { items: unknown[] }): boolean {
  return Array.isArray(record?.items) && record.items.length > 0;
}

export class EmptyCommerceRecordError extends Error {
  constructor() {
    super('The Commerce record has no items.');
  }
}

export function requireCommerceItems<T extends { items: unknown[] }>(record: T): T {
  if (!hasCommerceItems(record)) {
    throw new EmptyCommerceRecordError();
  }
  return record;
}
