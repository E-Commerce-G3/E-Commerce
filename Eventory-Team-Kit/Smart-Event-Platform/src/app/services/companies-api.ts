import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, map, of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type {
  Company,
  CompanyQuery,
  CompanyVisibility,
  CreateCompanyInput,
  UpdateCompanyInput,
} from '../models/company';
import { companyFromApiDto, companyToApiDto, type CompanyApiDto } from './company-api-dto';
import { emptyListOn404, exactMatches } from './mockapi';

/**
 * Owns all HTTP access and serialization for the P6 companies resource.
 */
@Injectable({ providedIn: 'root' })
export class CompaniesApi {
  private readonly http = inject(HttpClient);

  getCompanies(query: CompanyQuery = {}): Observable<Company[]> {
    return defer(() => {
      let params = new HttpParams();
      if (query.userId) params = params.set('userId', query.userId);
      if (query.status) params = params.set('status', query.status);
      if (query.type) params = params.set('type', query.type);

      return this.http.get<CompanyApiDto[]>(this.companiesUrl(), { params, cache: 'no-store' }).pipe(
        emptyListOn404<CompanyApiDto>(),
        map((companies) => exactMatches(companies.map(companyFromApiDto), query)),
      );
    });
  }

  getCompanyById(id: string): Observable<Company | undefined> {
    return defer(() =>
      this.http.get<CompanyApiDto>(`${this.companiesUrl()}/${encodeURIComponent(id)}`, { cache: 'no-store' }).pipe(
        map(companyFromApiDto),
      ),
    ).pipe(
      catchError((error: unknown) =>
        error instanceof HttpErrorResponse && error.status === 404 ? of(undefined) : throwError(() => error),
      ),
    );
  }

  getCompaniesByUserId(userId: string): Observable<Company[]> {
    return this.getCompanies({ userId });
  }

  addCompany(company: CreateCompanyInput): Observable<Company> {
    if (!company.name.trim()) return throwError(() => new Error('Company name is required.'));
    return defer(() => this.http.post<CompanyApiDto>(this.companiesUrl(), companyToApiDto(company))).pipe(
      map(companyFromApiDto),
    );
  }

  updateCompany(id: string, company: UpdateCompanyInput): Observable<Company> {
    if (company.name !== undefined && !company.name.trim()) {
      return throwError(() => new Error('Company name is required.'));
    }
    return defer(() =>
      // MockAPI CORS allows PUT but not PATCH, and its PUT keeps fields that are not sent.
      this.http.put<CompanyApiDto>(`${this.companiesUrl()}/${encodeURIComponent(id)}`, companyToApiDto(company)),
    ).pipe(map(companyFromApiDto));
  }

  /**
   * Listing visibility only (AGENTS.md, "Changes from the PDF" 4); account approval stays in RTDB.
   * Integration 2026-12-09: used by the admin Manage Companies page (53). Company pages keep using
   * updateCompany(), which cannot change visibility.
   */
  setVisibility(id: string, status: CompanyVisibility): Observable<Company> {
    if (!id.trim()) return throwError(() => new Error('A company id is required.'));
    if (status !== 'visible' && status !== 'hidden') {
      return throwError(() => new Error('Visibility must be visible or hidden.'));
    }
    return defer(() =>
      this.http.put<CompanyApiDto>(`${this.companiesUrl()}/${encodeURIComponent(id)}`, { status }),
    ).pipe(map(companyFromApiDto));
  }

  private companiesUrl(): string {
    const configuredUrl = environment.api.companies.trim().replace(/\/+$/, '');
    if (!configuredUrl) throw new Error('Companies API URL is not configured.');
    return configuredUrl.endsWith('/companies') ? configuredUrl : `${configuredUrl}/companies`;
  }
}
