// The signed-in company, for every company-side page. Owner: Ghaith (P2), shared UI.
// One lookup for the whole app: the `companies` record (Amani's CompaniesApi) whose `userId`
// is the Firebase uid from Abdallah's AuthService. Hidden listings count too: visibility is
// not approval (AGENTS.md, "Changes from the PDF" 4). Registration creates the record (ABD).
import { Injectable, inject } from '@angular/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import type { Company } from '../models/company';
import { AuthService } from '../services/auth';
import { CompaniesApi } from '../services/companies-api';

@Injectable({ providedIn: 'root' })
export class CurrentCompany {
  private readonly auth = inject(AuthService);
  private readonly companiesApi = inject(CompaniesApi);

  /**
   * The signed-in account's company, or null for a guest, a customer, or an account whose
   * company record is missing or duplicated. Waits for Firebase to restore the session and asks
   * the API fresh each time (MockAPI filters aren't exact, so the uid is checked again here).
   */
  async company(): Promise<Company | null> {
    const uid = (await this.auth.ready())?.uid;
    if (!uid) return null;
    const records = await firstValueFrom(
      this.companiesApi.getCompaniesByUserId(uid).pipe(catchError(() => of([] as Company[]))),
    );
    const own = records.filter((c) => c.userId === uid && c.id);
    return own.length === 1 ? own[0] : null;
  }

  /** The signed-in company's MockAPI id (`companyId` / `providerId`), or null. */
  async id(): Promise<string | null> {
    return (await this.company())?.id ?? null;
  }
}
