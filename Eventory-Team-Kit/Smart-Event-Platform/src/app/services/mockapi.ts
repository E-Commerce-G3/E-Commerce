// Small MockAPI helpers, added by P4 Saif (SAI-01). Any member may import them.
import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, of, throwError } from 'rxjs';

/** Thrown (as an Observable error) when an environment.api.<key> is still empty. */
export class ApiNotConfiguredError extends Error {
  constructor(key: string) {
    super(`MockAPI base URL "environment.api.${key}" is not configured yet.`);
    this.name = 'ApiNotConfiguredError';
  }
}

/** Joins a base URL and a resource path, or returns null when the base URL is empty. */
export function resourceUrl(baseUrl: string, resource: string): string | null {
  const base = baseUrl.trim().replace(/\/+$/, '');
  return base ? `${base}/${resource}` : null;
}

export function notConfigured<T>(key: string): Observable<T> {
  return throwError(() => new ApiNotConfiguredError(key));
}

/** Builds query params from a filter object, skipping empty values. */
export function filterParams(filter: object = {}): HttpParams {
  let params = new HttpParams();
  for (const [name, value] of Object.entries(filter)) {
    if (value !== undefined && value !== null && value !== '') {
      params = params.set(name, String(value));
    }
  }
  return params;
}

/**
 * MockAPI filters match substrings (companyId=1 also returns companyId=10).
 * Keeps only records whose fields equal every non-empty filter value.
 */
export function exactMatches<T>(records: T[], filter: object = {}): T[] {
  const wanted = Object.entries(filter).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return records.filter((record) =>
    wanted.every(([key, value]) => String((record as Record<string, unknown>)[key]) === String(value)),
  );
}

/**
 * MockAPI answers a filtered list that matches nothing with 404 "Not found".
 * Lists treat that as an empty result; every other error is passed on.
 */
export function emptyListOn404<T>() {
  return catchError<T[], Observable<T[]>>((error: unknown) =>
    error instanceof HttpErrorResponse && error.status === 404 ? of([]) : throwError(() => error),
  );
}
