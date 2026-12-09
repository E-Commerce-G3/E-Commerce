import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, defer, map, of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type { Company, CompanyQuery, CreateCompanyInput, UpdateCompanyInput } from '../models/company';
import { companyApiErrorKind, companyFromApiDto, companyToApiDto, type CompanyApiDto } from './company-api-dto';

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

      return this.http.get<CompanyApiDto[]>(this.companiesUrl(), { params }).pipe(
        map((companies) => companies.map(companyFromApiDto)),
        map((companies) => query.status ? companies.filter((company) => company.status === query.status) : companies),
      );
    });
  }

  getCompanyById(id: string): Observable<Company | undefined> {
    return defer(() =>
      this.http.get<CompanyApiDto>(`${this.companiesUrl()}/${encodeURIComponent(id)}`).pipe(
        map(companyFromApiDto),
      ),
    ).pipe(
      catchError((error: unknown) =>
        error instanceof HttpErrorResponse && companyApiErrorKind(error) === 'not-found' ? of(undefined) : throwError(() => error),
      ),
    );
  }

  getCompaniesByUserId(userId: string): Observable<Company[]> {
    return this.getCompanies({ userId });
  }

  addCompany(company: CreateCompanyInput): Observable<Company> {
    if (!company.name.trim()) return throwError(() => new Error('اسم الشركة مطلوب.'));
    return defer(() => this.http.post<CompanyApiDto>(this.companiesUrl(), companyToApiDto(company))).pipe(
      map(companyFromApiDto),
    );
  }

  updateCompany(id: string, company: UpdateCompanyInput): Observable<Company> {
    if (company.name !== undefined && !company.name.trim()) {
      return throwError(() => new Error('اسم الشركة مطلوب.'));
    }
    return defer(() =>
      this.http.patch<CompanyApiDto>(`${this.companiesUrl()}/${encodeURIComponent(id)}`, companyToApiDto(company)),
    ).pipe(map(companyFromApiDto));
  }

  private companiesUrl(): string {
    const configuredUrl = environment.api.companies.trim().replace(/\/+$/, '');
    if (!configuredUrl) throw new Error('Companies API URL is not configured.');
    return configuredUrl.endsWith('/companies') ? configuredUrl : `${configuredUrl}/companies`;
  }
}
