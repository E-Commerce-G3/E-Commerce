import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export interface CompanyRegistration {
  userId: string;
  name: string;
  email: string;
  phone?: string;
}

@Injectable({ providedIn: 'root' })
export class CompanyRegistrationApi {
  private readonly baseUrl = environment.api.companies.trim().replace(/\/+$/, '');

  async ensureProfile({ userId, name, email, phone }: CompanyRegistration): Promise<boolean> {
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

    const created = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        name,
        type: '',
        logo: '',
        coverImage: '',
        description: '',
        location: '',
        status: 'hidden',
        contactInfo: JSON.stringify({ email, ...(phone ? { phone } : {}) }),
        gallery: JSON.stringify([]),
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
