import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, defer, map, of, throwError, timeout } from 'rxjs';
import { environment } from '../../environments/environment';

export interface StoredCustomerProfile {
  firebaseUid: string;
  name: string;
  email: string;
  phone: string;
  addresses?: unknown;
}

// Read-only until Abdallah's Users service is available on this branch.
@Injectable({ providedIn: 'root' })
export class CustomerProfilesApi {
  private readonly http = inject(HttpClient);

  find(customerId: string) {
    return defer(() => {
      const base = environment.api.auth.trim().replace(/\/+$/, '');
      if (!base) throw new Error('Configure environment.api.auth to load customer profiles.');
      return this.http.get<StoredCustomerProfile[]>(`${base}/users`, { params: { firebaseUid: customerId } });
    }).pipe(
      timeout(8_000),
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
        ? of([]) : throwError(() => error)),
      map(rows => {
        const matches = rows.filter(row => row?.firebaseUid === customerId);
        if (matches.length > 1) throw new Error('Multiple profiles match this Firebase UID.');
        const profile = matches[0];
        return profile ? {
          firebaseUid: customerId,
          name: text(profile.name),
          email: text(profile.email),
          phone: text(profile.phone),
          addresses: profile.addresses,
        } : null;
      }),
    );
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
