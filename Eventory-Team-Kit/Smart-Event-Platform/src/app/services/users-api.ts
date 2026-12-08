import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { NewUserProfile, UserAddress, UserProfile, UserProfileDetails } from '../models/user-profile';

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly baseUrl = environment.api.auth.trim().replace(/\/+$/, '');
  readonly configured = Boolean(this.baseUrl);

  async findByFirebaseUid(uid: string): Promise<UserProfile | null> {
    const url = this.endpoint();
    url.searchParams.set('firebaseUid', uid);
    const response = await this.request(url);

    // MockAPI can return 404 when a filtered query has no matches.
    if (response.status === 404) {
      return null;
    }
    this.requireSuccess(response);

    const records = (await response.json()) as UserProfile[];
    // Some filter configurations can return broader matches. Always require the exact uid.
    const matches = records.filter((record) => record.firebaseUid === uid);
    if (matches.length > 1) {
      throw new Error('Multiple profiles match this Firebase user. Ask the team to reconcile them.');
    }
    return matches[0] ?? null;
  }

  async create(profile: NewUserProfile): Promise<UserProfile> {
    if (!profile.firebaseUid.trim()) {
      throw new Error('A Firebase uid is required to create a profile.');
    }
    const existing = await this.findByFirebaseUid(profile.firebaseUid);
    if (existing) {
      return existing;
    }

    return this.write(this.endpoint(), 'POST', {
      firebaseUid: profile.firebaseUid,
      ...this.details(profile),
    });
  }

  update(id: string, details: Partial<UserProfileDetails>): Promise<UserProfile> {
    if (!id.trim()) {
      throw new Error('A MockAPI profile id is required to update a profile.');
    }
    return this.write(this.endpoint(id), 'PUT', this.details(details));
  }

  private endpoint(id?: string): URL {
    if (!this.configured) {
      throw new Error('The MockAPI users URL has not been configured.');
    }
    return new URL(id ? `${this.baseUrl}/users/${encodeURIComponent(id)}` : `${this.baseUrl}/users`);
  }

  private details(details: Partial<UserProfileDetails>): Partial<UserProfileDetails> {
    const { name, email, phone, addresses } = details;
    if (name !== undefined && !name.trim()) {
      throw new Error('A name is required.');
    }
    if (email !== undefined && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new Error('Enter a valid email address.');
    }
    if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) {
      throw new Error('Use 7–15 digits for the phone number, with an optional + at the start.');
    }
    if (addresses !== undefined) {
      this.checkAddresses(addresses);
    }
    return { name, email, phone, addresses };
  }

  private checkAddresses(addresses: readonly UserAddress[]): void {
    if (!Array.isArray(addresses)) {
      throw new Error('Addresses must be an array.');
    }

    const ids = new Set<string>();
    for (const address of addresses) {
      if (!address || ![address.id, address.label, address.city, address.addressLine1]
        .every((value) => typeof value === 'string' && value.trim())) {
        throw new Error('Each address needs an ID, label, city, and address line.');
      }
      if (ids.has(address.id.trim())) {
        throw new Error('Each address needs a unique ID.');
      }
      if (address.kind !== undefined && address.kind !== 'delivery' && address.kind !== 'event') {
        throw new Error('Choose delivery or event as the address type.');
      }
      ids.add(address.id.trim());
    }
  }

  private async write(
    url: URL,
    method: 'POST' | 'PUT',
    details: Partial<NewUserProfile>,
  ): Promise<UserProfile> {
    const response = await this.request(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details),
    });
    this.requireSuccess(response);
    return response.json();
  }

  private request(url: URL, options?: RequestInit): Promise<Response> {
    return fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  }

  private requireSuccess(response: Response): void {
    if (!response.ok) {
      throw new Error(`The MockAPI users request failed (HTTP ${response.status}).`);
    }
  }
}
