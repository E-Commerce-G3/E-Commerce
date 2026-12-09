import { HttpClient } from '@angular/common/http';
import { defer, map, Observable, of, throwError } from 'rxjs';
import { emptyListOn404 } from './mockapi';

export const demoCompanyId = 'eventory-demo-provider';

type RecordWithId = { id: string; companyId: string; name: string };

export class CatalogResource<T extends RecordWithId> {
  private readonly endpoint: string;
  private readonly storageKey: string;

  constructor(
    private readonly http: HttpClient,
    baseUrl: string,
    resource: string,
    private readonly examples: readonly T[],
  ) {
    this.endpoint = baseUrl.trim() ? baseUrl.trim().replace(/\/+$/, '') + '/' + resource : '';
    this.storageKey = 'eventory.catalog.demo.' + resource;
  }

  get isDemo(): boolean {
    return !this.endpoint;
  }

  list(filter: Partial<Pick<T, 'companyId'>> = {}): Observable<T[]> {
    const source = this.endpoint
      ? this.http.get<T[]>(this.endpoint).pipe(
          emptyListOn404<T>(),
          map((records) => records.sort((a, b) => Number(b.id) - Number(a.id))),
        )
      : defer(() => of(this.readDemo()));
    return source.pipe(
      map((records) =>
        records.filter((record) => !filter.companyId || record.companyId === filter.companyId),
      ),
    );
  }

  get(id: string): Observable<T | undefined> {
    if (this.endpoint) {
      return this.http.get<T>(this.endpoint + '/' + encodeURIComponent(id));
    }
    return defer(() => of(this.readDemo().find((record) => record.id === id)));
  }

  create(value: Omit<T, 'id'>): Observable<T> {
    if (this.endpoint) return this.http.post<T>(this.endpoint, value);
    return defer(() => {
      const record = { ...value, id: crypto.randomUUID() } as T;
      this.writeDemo([record, ...this.readDemo()]);
      return of(record);
    });
  }

  update(id: string, value: Partial<Omit<T, 'id'>>): Observable<T> {
    if (this.endpoint) return this.http.put<T>(this.endpoint + '/' + encodeURIComponent(id), value);
    return defer(() => {
      const records = this.readDemo();
      const existing = records.find((record) => record.id === id);
      if (!existing) {
        return throwError(() => new Error('This listing is no longer available.'));
      }
      const record = { ...existing, ...value, id };
      this.writeDemo(records.map((entry) => (entry.id === id ? record : entry)));
      return of(record);
    });
  }

  remove(id: string): Observable<unknown> {
    if (this.endpoint) return this.http.delete(this.endpoint + '/' + encodeURIComponent(id));
    return defer(() => {
      this.writeDemo(this.readDemo().filter((record) => record.id !== id));
      return of(undefined);
    });
  }

  private readDemo(): T[] {
    const saved = localStorage.getItem(this.storageKey);
    return saved ? (JSON.parse(saved) as T[]) : structuredClone([...this.examples]);
  }

  private writeDemo(records: T[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(records));
  }
}
