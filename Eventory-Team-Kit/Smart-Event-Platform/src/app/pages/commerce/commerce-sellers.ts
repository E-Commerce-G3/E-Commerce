import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, forkJoin, map, of, throwError, timeout } from 'rxjs';
import type { Company } from '../../models/company';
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

  // Future seller guards call this with the UID of an active Firebase company account.
  findCompanyIdByOwner(uid: string) {
    if (!uid.trim()) return of(null);

    return this.companies.getCompaniesByUserId(uid).pipe(
      timeout(5_000),
      // MockAPI answers 404 when the filter matches nothing.
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
        ? of([] as Company[]) : throwError(() => error)),
      map(companies => {
        const matches = companies.filter(company => company.userId === uid);
        const id = matches[0]?.id;
        return matches.length === 1 && id.trim() ? id : null;
      }),
    );
  }
}
