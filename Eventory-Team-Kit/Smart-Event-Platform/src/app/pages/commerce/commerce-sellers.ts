import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, of, throwError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

interface CompanyReference {
  id: string;
  userId: string;
  name?: string;
}

// Read-only Companies integration until Amani's CompaniesApi is on this branch.
@Injectable({ providedIn: 'root' })
export class CommerceSellers {
  private readonly http = inject(HttpClient);
  private readonly endpoint = environment.api.companies + '/companies';

  readNames(ids: Iterable<string>) {
    const companyIds = [...new Set(ids)];
    if (!companyIds.length) return of(new Map<string, string>());

    return forkJoin(companyIds.map(id => this.http.get<CompanyReference>(
      `${this.endpoint}/${encodeURIComponent(id)}`,
    ).pipe(
      timeout(5_000),
      map(company => company?.id === id && typeof company.name === 'string' ? company.name.trim() : ''),
      catchError(() => of('')),
      map(name => [id, name] as const),
    ))).pipe(map(entries => new Map(entries.filter(([, name]) => !!name))));
  }

  // Future seller guards call this with the UID of an active Firebase company account.
  findCompanyIdByOwner(uid: string) {
    if (!uid.trim()) return of(null);

    return this.http.get<CompanyReference[]>(this.endpoint, { params: { userId: uid }, cache: 'no-store' }).pipe(
      timeout(5_000),
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
        ? of([]) : throwError(() => error)),
      map(companies => {
        const matches = companies.filter(company => company?.userId === uid);
        const id = matches[0]?.id;
        return matches.length === 1 && typeof id === 'string' && id.trim() ? id : null;
      }),
    );
  }
}
