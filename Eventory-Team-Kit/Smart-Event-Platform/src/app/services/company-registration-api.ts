import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export interface CompanyRegistration {
  userId: string;
  name: string;
  type: 'company' | 'serviceProvider';
  email: string;
  phone?: string;
}

@Injectable({ providedIn: 'root' })
export class CompanyRegistrationApi {
  private readonly baseUrl = environment.api.companies.trim().replace(/\/+$/, '');

  async ensureProfile({ userId, name, type, email, phone }: CompanyRegistration): Promise<boolean> {
    if (!this.baseUrl) {
      return false;
    }

    const endpoint = new URL(`${this.baseUrl}/companies`);
    const lookup = new URL(endpoint);
    lookup.searchParams.set('userId', userId);
    const result = await fetch(lookup, { signal: AbortSignal.timeout(8000) });

    if (result.ok) {
      const companies = (await result.json()) as { userId: string }[];
      const matches = companies.filter((company) => company.userId === userId);
      if (matches.length > 1) {
        throw new Error('Multiple company profiles match this Firebase account.');
      }
      if (matches.length === 1) {
        return true;
      }
    } else if (result.status !== 404) {
      throw new Error(`Company profile lookup failed (HTTP ${result.status}).`);
    }

    // AMA-10 proposal: the listing starts hidden. Account approval is stored in Firebase.
    const created = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        name,
        type,
        status: 'hidden',
        contactInfo: { email, ...(phone ? { phone } : {}) },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!created.ok) {
      return false;
    }
    const profile = (await created.json()) as { userId?: string };
    return profile.userId === userId;
  }
}
