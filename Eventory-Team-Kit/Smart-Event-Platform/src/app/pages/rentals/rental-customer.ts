// The signed-in customer for the rental pages. Owner of this helper: P2 Ghaith.
// Reads Abdallah's AuthService (Firebase session + RTDB account, ABD-05) and UsersApi
// (MockAPI profile). Rentals store the Firebase uid as `customerId` (AGENTS.md, IDs).
import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../services/auth';
import { UsersApi } from '../../services/users-api';

export interface CustomerAddress {
  id: string;
  label: string;
  line: string;
}

export interface RentalCustomer {
  firebaseUid: string;
  name: string;
  email: string;
  phone: string;
  addresses: CustomerAddress[];
}

/**
 * Amani owns the address shape (open team decision), so nothing is assumed about it:
 * a text entry is shown as is, and an object is shown as its text fields joined.
 */
function toAddresses(entries: readonly unknown[] | undefined): CustomerAddress[] {
  return (entries ?? []).flatMap((entry, i) => {
    const fields =
      typeof entry === 'string'
        ? [entry]
        : entry && typeof entry === 'object'
          ? Object.entries(entry)
              .filter(([key, value]) => key !== 'id' && typeof value === 'string' && value.trim())
              .map(([, value]) => value as string)
          : [];
    if (!fields.length) return [];
    const id = (entry as { id?: unknown })?.id;
    return [
      {
        id: typeof id === 'string' ? id : `address-${i}`,
        label: `Address ${i + 1}`,
        line: fields.join(', '),
      },
    ];
  });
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
    if (!access) return null;
    const uid = access.user.uid;
    const profile = this.usersApi.configured
      ? await this.usersApi.findByFirebaseUid(uid).catch(() => null)
      : null;
    return {
      firebaseUid: uid,
      name: access.account?.fullName || profile?.name || access.user.displayName || '',
      email: access.account?.email || profile?.email || access.user.email || '',
      phone: access.account?.phone || profile?.phone || '',
      addresses: toAddresses(profile?.addresses),
    };
  }
}
