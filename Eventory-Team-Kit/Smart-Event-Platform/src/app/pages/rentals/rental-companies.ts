// Rental view of Amani's `companies` (owner P6). Owner of this adapter: P2 Ghaith.
// Read-only: it reads through Amani's CompaniesApi (the only source of companies), which
// parses `contactInfo` and `gallery` safely. `id` is the `companyId`/`providerId`; `userId`
// is the owner's Firebase uid; `status` is listing visibility (visible | hidden).
// Records whose ids aren't in Amani's API (old test ids) show as "Company <id>".
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import type { Company } from '../../models/company';
import { CompaniesApi } from '../../services/companies-api';
import { CurrentCompany } from '../../shared/current-company';

/** What the rental pages show about a company. */
export interface RentalCompany {
  id: string;
  /** Firebase uid of the company account. */
  userId: string;
  name: string;
  /** City or full location, as Amani stores it. */
  location: string;
  email: string;
  phone: string;
}

function toCompany(company: Company): RentalCompany {
  return {
    id: company.id,
    userId: company.userId.trim(),
    name: company.name.trim() || `Company ${company.id}`,
    location: company.location.trim(),
    email: company.contactInfo.email.trim(),
    phone: company.contactInfo.phone.trim(),
  };
}

@Injectable({ providedIn: 'root' })
export class RentalCompanies {
  private readonly companiesApi = inject(CompaniesApi);
  private readonly currentCompany = inject(CurrentCompany);

  /** Every company by id, loaded once per visit; empty if the API fails. */
  private readonly all$: Observable<Record<string, RentalCompany>> = this.load().pipe(
    catchError(() => of({})),
    shareReplay(1),
  );

  byId(): Observable<Record<string, RentalCompany>> {
    return this.all$;
  }

  get(id: string): Observable<RentalCompany | null> {
    return this.all$.pipe(map((all) => all[id] ?? null));
  }

  /**
   * The company id of the signed-in account (`companies.userId` = Firebase uid, hidden ones too),
   * or null when no company record belongs to it.
   */
  async currentId(): Promise<string | null> {
    return this.currentCompany.id();
  }

  private load(): Observable<Record<string, RentalCompany>> {
    return this.companiesApi
      .getCompanies()
      .pipe(map((companies) => Object.fromEntries(companies.map(toCompany).map((c) => [c.id, c]))));
  }
}

/** Display name for a company id, with a generic label for unknown ids. */
export function nameOf(companies: Record<string, RentalCompany>, id: string): string {
  return companies[id]?.name ?? 'Eventory seller';
}
