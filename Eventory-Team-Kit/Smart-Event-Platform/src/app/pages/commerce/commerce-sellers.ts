import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, of, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

// Optional display names until Amani's CompaniesApi is available.
@Injectable({ providedIn: 'root' })
export class CommerceSellers {
  private readonly http = inject(HttpClient);

  readNames(ids: Iterable<string>) {
    const base = environment.api.companies.trim().replace(/\/+$/, '');
    const companyIds = base ? [...new Set(ids)] : [];
    if (!companyIds.length) return of(new Map<string, string>());

    return forkJoin(companyIds.map(id => this.http.get<{ id: string; name?: string }>(
      `${base}/companies/${encodeURIComponent(id)}`,
    ).pipe(
      timeout(5_000),
      map(company => company?.id === id && typeof company.name === 'string' ? company.name.trim() : ''),
      catchError(() => of('')),
      map(name => [id, name] as const),
    ))).pipe(map(entries => new Map(entries.filter(([, name]) => !!name))));
  }
}
