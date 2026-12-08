// Who is using an advanced page, plus company names: shared by Agent B's pages (brief 22–24, 29).
// Reads through the owners' services: Abdallah's AuthService, Ghaith's CurrentCompany and
// Amani's CompaniesApi. Nothing is written here.
import { Component, Injectable, inject } from '@angular/core';
import { catchError, firstValueFrom, map, of, shareReplay } from 'rxjs';
import type { Company } from '../../../../models/company';
import { AuthService } from '../../../../services/auth';
import { CompaniesApi } from '../../../../services/companies-api';
import { CurrentCompany } from '../../../../shared/current-company';
import { ADVANCED_DATA_IS_LOCAL } from './advanced-store';

@Injectable({ providedIn: 'root' })
export class AdvancedSession {
  private readonly auth = inject(AuthService);
  private readonly currentCompany = inject(CurrentCompany);
  private readonly companiesApi = inject(CompaniesApi);

  private readonly companies$ = this.companiesApi.getCompanies().pipe(
    catchError(() => of([] as Company[])),
    shareReplay(1),
  );

  /** Signed-in Firebase uid, or null. */
  async uid(): Promise<string | null> {
    return (await this.auth.ready().catch(() => null))?.uid ?? null;
  }

  /** Signed-in company's MockAPI id, or null. */
  companyId(): Promise<string | null> {
    return this.currentCompany.id().catch(() => null);
  }

  companies(): Promise<Company[]> {
    return firstValueFrom(this.companies$);
  }

  async companyNames(): Promise<Map<string, string>> {
    return firstValueFrom(
      this.companies$.pipe(map((list) => new Map(list.map((c) => [c.id, c.name?.trim() || `Company ${c.id}`])))),
    );
  }
}

/** Banner shown while the advanced data lives in this browser only. */
@Component({
  selector: 'app-advanced-data-note',
  template: `
    @if (local) {
      <p class="alert alert-info" role="note">
        Preview mode: the new MockAPI project for this feature isn't created yet, so records are saved in this
        browser only. Other accounts on other browsers won't see them.
      </p>
    }
  `,
})
export class AdvancedDataNote {
  protected readonly local = ADVANCED_DATA_IS_LOCAL;
}
