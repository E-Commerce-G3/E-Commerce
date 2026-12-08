import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { OrderAddress } from '../../../models/order';

interface Profile {
  firebaseUid: string;
  name?: string;
  email?: string;
  phone?: string;
  addresses?: unknown;
}

export interface SavedAddress extends OrderAddress {
  label?: string;
}

// Read-only until Abdallah's profile service is available.
@Injectable({ providedIn: 'root' })
export class CheckoutProfile {
  private readonly http = inject(HttpClient);

  async find(customerId: string) {
    const base = environment.api.auth.trim().replace(/\/+$/, '');
    if (!base) throw new Error('Configure environment.api.auth to load checkout profiles.');

    const rows = await firstValueFrom(this.http.get<Profile[]>(`${base}/users`, {
      params: { firebaseUid: customerId },
    }).pipe(catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404
      ? of([])
      : throwError(() => error))));
    const matches = rows.filter(row => row.firebaseUid === customerId);
    if (matches.length > 1) throw new Error('Multiple profiles match this Firebase uid.');
    const profile = matches[0];
    return {
      fullName: text(profile?.name),
      email: text(profile?.email),
      phone: text(profile?.phone),
      addresses: normalizeAddresses(profile?.addresses),
    };
  }
}

function normalizeAddresses(value: unknown): SavedAddress[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) return [];
    const address = entry as Record<string, unknown>;
    const line1 = text(address['line1']);
    const city = text(address['city']);
    if (!line1 || !city) return [];

    return [{ line1, city, line2: text(address['line2']) || undefined, label: text(address['label']) || undefined }];
  });
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
