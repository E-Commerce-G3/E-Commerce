// The signed-in customer for the rental pages. Owner of this helper: P2 Ghaith.
// Reads Abdallah's AuthService (Firebase session + RTDB account, ABD-05) and UsersApi
// (MockAPI profile). Rentals store the Firebase uid as `customerId` (AGENTS.md, IDs).
import { normalizeAddresses, type SavedAddress } from '../commerce/checkout/checkout-profile';
import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../services/auth';
import { UsersApi } from '../../services/users-api';

export interface RentalCustomer {
  firebaseUid: string;
  name: string;
  email: string;
  phone: string;
  addresses: SavedAddress[];
}

@Injectable({ providedIn: 'root' })
export class RentalCustomers {
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);

  /** The signed-in user's Firebase uid, once Firebase has restored the session; null for a guest. */
  async currentUid(): Promise<string | null> {
    return (await this.auth.ready())?.uid ?? null;
  }

  /**
   * The signed-in customer with contact details, or null for a guest.
   * The RTDB account comes first; the MockAPI profile adds addresses and fills gaps.
   * A profile that can't be loaded only means no saved addresses.
   */
  async current(): Promise<RentalCustomer | null> {
    const access = await this.auth.sessionAccess();
    if (access?.account?.accountType !== 'customer') return null;
    const uid = access.user.uid;
    const profile = this.usersApi.configured
      ? await this.usersApi.findByFirebaseUid(uid).catch(() => null)
      : null;
    return {
      firebaseUid: uid,
      name: access.account?.fullName || profile?.name || access.user.displayName || '',
      email: access.account?.email || profile?.email || access.user.email || '',
      phone: access.account?.phone || profile?.phone || '',
      addresses: normalizeAddresses(profile?.addresses),
    };
  }
}
