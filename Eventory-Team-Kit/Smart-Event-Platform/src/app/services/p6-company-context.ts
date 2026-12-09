import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, of, catchError, throwError } from 'rxjs';
import type { Company } from '../models/company';
import { AuthService } from './auth';
import { CompaniesApi } from './companies-api';
import { companiesForFirebaseUid } from './p6-page-logic';

export type CompanyContextResult =
  | { kind: 'signed-out' }
  | { kind: 'wrong-account' }
  | { kind: 'ready'; uid: string; companies: Company[] };

/** Resolves only companies whose stored owner is the current Firebase UID. */
@Injectable({ providedIn: 'root' })
export class P6CompanyContext {
  private readonly auth = inject(AuthService);
  private readonly companiesApi = inject(CompaniesApi);

  async load(): Promise<CompanyContextResult> {
    const user = await this.auth.ready();
    if (!user) return { kind: 'signed-out' };

    const uid = this.auth.currentUid() ?? user.uid;
    if (uid !== user.uid) return { kind: 'signed-out' };
    const access = await this.auth.sessionAccess();
    if (!access || access.user.uid !== uid) return { kind: 'signed-out' };
    if (access.account?.accountType !== 'company' && access.account?.accountType !== 'serviceProvider') {
      return { kind: 'wrong-account' };
    }

    const records = await firstValueFrom(this.companiesApi.getCompaniesByUserId(uid).pipe(
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
        ? of([] as Company[])
        : throwError(() => error)),
    ));
    return { kind: 'ready', uid, companies: companiesForFirebaseUid(uid, records) };
  }
}
