import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, of, timeout } from 'rxjs';
import { CompaniesApi } from '../../services/companies-api';

// Seller names and ownership, read through Amani's CompaniesApi (the only source of companies).
@Injectable({ providedIn: 'root' })
export class CommerceSellers {
  private readonly companies = inject(CompaniesApi);

  readNames(ids: Iterable<string>) {
    const companyIds = [...new Set(ids)];
    if (!companyIds.length) return of(new Map<string, string>());

    return forkJoin(companyIds.map(id => this.companies.getCompanyById(id).pipe(
      timeout(5_000),
      map(company => company?.id === id ? company.name.trim() : ''),
      catchError(() => of('')),
      map(name => [id, name] as const),
    ))).pipe(map(entries => new Map(entries.filter(([, name]) => !!name))));
  }

}
