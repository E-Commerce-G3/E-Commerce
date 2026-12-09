import { UiEmptyState, UiIcon, UiPageHeader, UiSheet } from '../../../shared/ui';
import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { UserAddress, UserProfile } from '../../../models/user-profile';
import { AuthService } from '../../../services/auth';
import { UsersApi } from '../../../services/users-api';

type LoadState = 'loading' | 'ready' | 'missing' | 'error';

const emptyDraft = () => ({
  label: '',
  kind: 'delivery' as 'delivery' | 'event',
  city: '',
  addressLine1: '',
  addressLine2: '',
  postalCode: '',
  country: 'Jordan',
});

/**
 * Page 39 (P6 Amani). Addresses live in the signed-in user's MockAPI profile (`users.addresses`,
 * proposed UserAddress shape in AGENTS.md). Checkout and Rental Checkout read the same list.
 * Every write re-reads the profile first and replaces only the address list.
 */
@Component({
  selector: 'app-my-addresses',
  imports: [FormsModule, RouterLink, UiPageHeader, UiIcon, UiSheet, UiEmptyState],
  templateUrl: './my-addresses.html',
  styleUrls: ['../account.css', './my-addresses.css'],
})
export class MyAddresses {
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);

  protected readonly addresses = signal<readonly UserAddress[]>([]);
  protected readonly state = signal<LoadState>('loading');
  protected readonly saving = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editingAddressId = signal<string | undefined>(undefined);
  protected readonly deleteCandidate = signal<UserAddress | undefined>(undefined);
  protected readonly actionMessage = signal('');
  protected readonly actionError = signal('');
  protected draft = emptyDraft();
  private uid = '';

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      this.uid = (await this.auth.ready())?.uid ?? '';
      if (!this.uid) throw new Error('signed out');
      const profile = await this.usersApi.findByFirebaseUid(this.uid);
      this.addresses.set(profile?.addresses ?? []);
      this.state.set(profile ? 'ready' : 'missing');
    } catch {
      this.state.set('error');
    }
  }

  protected details(address: UserAddress): string[] {
    return [
      address.addressLine1,
      address.addressLine2,
      [address.city, address.postalCode].filter(Boolean).join(' '),
      address.country,
    ].filter((line): line is string => !!line?.trim());
  }

  protected openAddForm(): void {
    this.draft = emptyDraft();
    this.editingAddressId.set(undefined);
    this.actionError.set('');
    this.formOpen.set(true);
  }

  protected openEditForm(address: UserAddress): void {
    this.draft = {
      label: address.label,
      kind: address.kind ?? 'delivery',
      city: address.city,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 ?? '',
      postalCode: address.postalCode ?? '',
      country: address.country ?? '',
    };
    this.editingAddressId.set(address.id);
    this.actionError.set('');
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.editingAddressId.set(undefined);
  }

  protected async saveAddress(form: NgForm): Promise<void> {
    this.actionError.set('');
    this.actionMessage.set('');
    const draft = this.draft;
    if (form.invalid || ![draft.label, draft.city, draft.addressLine1].every((v) => v.trim())) {
      form.form.markAllAsTouched();
      this.actionError.set('Enter the address name, city and street.');
      return;
    }
    const editingId = this.editingAddressId();
    const address: UserAddress = {
      id: editingId ?? crypto.randomUUID(),
      label: draft.label.trim(),
      kind: draft.kind,
      city: draft.city.trim(),
      addressLine1: draft.addressLine1.trim(),
      ...(draft.addressLine2.trim() ? { addressLine2: draft.addressLine2.trim() } : {}),
      ...(draft.postalCode.trim() ? { postalCode: draft.postalCode.trim() } : {}),
      ...(draft.country.trim() ? { country: draft.country.trim() } : {}),
    };
    const saved = await this.write((list) =>
      editingId ? list.map((entry) => (entry.id === editingId ? address : entry)) : [...list, address],
    );
    if (saved) {
      this.formOpen.set(false);
      this.editingAddressId.set(undefined);
      this.actionMessage.set('Address saved.');
    }
  }

  protected requestDelete(address: UserAddress): void {
    this.deleteCandidate.set(address);
  }

  protected cancelDelete(): void {
    if (!this.saving()) this.deleteCandidate.set(undefined);
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deleteCandidate();
    if (!target) return;
    const saved = await this.write((list) => list.filter((entry) => entry.id !== target.id));
    this.deleteCandidate.set(undefined);
    if (saved) this.actionMessage.set('Address deleted. Past orders keep their own copy of it.');
  }

  /** Re-reads the profile, applies the change to its current address list and saves it. */
  private async write(change: (list: readonly UserAddress[]) => UserAddress[]): Promise<boolean> {
    this.saving.set(true);
    this.actionError.set('');
    try {
      const latest: UserProfile | null = await this.usersApi.findByFirebaseUid(this.uid);
      if (!latest) throw new Error('missing profile');
      const updated = await this.usersApi.update(latest.id, { addresses: change(latest.addresses ?? []) });
      this.addresses.set(updated.addresses ?? []);
      return true;
    } catch {
      this.actionError.set('The change wasn\'t saved. Check your connection and try again.');
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
