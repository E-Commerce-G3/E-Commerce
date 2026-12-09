import { Injectable, inject } from '@angular/core';
import { defer, map } from 'rxjs';
import { UsersApi } from './users-api';

export interface StoredCustomerProfile {
  firebaseUid: string;
  name: string;
  email: string;
  phone: string;
  addresses?: unknown;
}

@Injectable({ providedIn: 'root' })
export class CustomerProfilesApi {
  private readonly users = inject(UsersApi);

  find(customerId: string) {
    return defer(() => this.users.findByFirebaseUid(customerId)).pipe(map(profile => profile ? {
      firebaseUid: profile.firebaseUid,
      name: text(profile.name),
      email: text(profile.email),
      phone: text(profile.phone),
      addresses: profile.addresses,
    } : null));
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
