import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { OrderAddress } from '../../../models/order';
import { CustomerProfilesApi } from '../../../services/customer-profiles-api';

export interface SavedAddress extends OrderAddress {
  label?: string;
}

@Injectable({ providedIn: 'root' })
export class CheckoutProfile {
  private readonly profiles = inject(CustomerProfilesApi);

  async find(customerId: string) {
    const profile = await firstValueFrom(this.profiles.find(customerId));
    return {
      fullName: profile?.name ?? '',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
      addresses: normalizeAddresses(profile?.addresses),
    };
  }
}

export function normalizeAddresses(value: unknown): SavedAddress[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) return [];
    const address = entry as Record<string, unknown>;
    if (address['kind'] === 'event') return [];
    const line1 = text(address['addressLine1']) || text(address['line1']);
    const city = text(address['city']);
    if (!line1 || !city) return [];

    const line2 = text(address['addressLine2']) || text(address['line2']);
    return [{ line1, city, line2: line2 || undefined, label: text(address['label']) || undefined }];
  });
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
