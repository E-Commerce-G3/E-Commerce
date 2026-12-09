import { UiEmptyState, UiIcon, UiPageHeader } from '../../../shared/ui';
import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import type { UserProfile } from '../../../models/user-profile';
import { AuthService, type AccountRecord } from '../../../services/auth';
import { UsersApi } from '../../../services/users-api';

type LoadState = 'loading' | 'ready' | 'missing' | 'error';

/**
 * Page 38 (P6 Amani). The profile is Abdallah's MockAPI `users` record, found by the signed-in
 * Firebase uid (integration 2026-12-09). The email is the Firebase sign-in email, so it is shown
 * read-only; the account type and approval status stay in Firebase.
 */
@Component({
  selector: 'app-my-profile',
  imports: [FormsModule, RouterLink, UiPageHeader, UiIcon, UiEmptyState],
  templateUrl: './my-profile.html',
  styleUrls: ['../account.css', './my-profile.css'],
})
export class MyProfile {
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);

  protected readonly profile = { name: '', email: '', phone: '' };
  protected readonly state = signal<LoadState>('loading');
  protected readonly saving = signal(false);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  protected password = { current: '', next: '', confirm: '' };
  protected readonly changingPassword = signal(false);
  protected readonly passwordError = signal('');
  protected readonly passwordSuccess = signal('');
  private record: UserProfile | null = null;
  private account: AccountRecord | null = null;
  private uid = '';

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    this.errorMessage.set('');
    try {
      const access = await this.auth.sessionAccess();
      if (!access) throw new Error('signed out');
      this.uid = access.user.uid;
      this.account = access.account;
      this.record = await this.usersApi.findByFirebaseUid(this.uid);
      this.fill(this.record);
      this.state.set(this.record ? 'ready' : 'missing');
    } catch {
      this.state.set('error');
    }
  }

  /** Finishes a registration whose profile write failed. UsersApi.create returns an existing match. */
  protected async createProfile(): Promise<void> {
    if (!this.uid || this.saving()) return;
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      const email = this.auth.currentUser()?.email ?? this.account?.email ?? '';
      this.record = await this.usersApi.create({
        firebaseUid: this.uid,
        name: this.account?.fullName || email.split('@')[0] || 'Eventory user',
        email,
        phone: this.account?.phone ?? '',
        addresses: [],
      });
      this.fill(this.record);
      this.state.set('ready');
      this.successMessage.set('Your profile was created.');
    } catch {
      this.errorMessage.set('The profile couldn\'t be created. Try again.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async save(form: NgForm): Promise<void> {
    this.successMessage.set('');
    this.errorMessage.set('');

    if (form.invalid || !this.record) {
      form.form.markAllAsTouched();
      this.errorMessage.set('Check the required fields before you continue.');
      return;
    }

    this.saving.set(true);
    try {
      // Re-read so another tab's address changes are not overwritten by this form.
      const latest = await this.usersApi.findByFirebaseUid(this.uid);
      if (!latest) throw new Error('missing');
      this.record = await this.usersApi.update(latest.id, {
        name: this.profile.name.trim(),
        phone: this.profile.phone.trim(),
        email: latest.email,
        addresses: latest.addresses ?? [],
      });
      this.fill(this.record);
      this.successMessage.set('Changes saved.');
    } catch {
      this.errorMessage.set('Your changes weren\'t saved. Check your connection and try again.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async changePassword(form: NgForm): Promise<void> {
    this.passwordError.set('');
    this.passwordSuccess.set('');
    const { current, next, confirm } = this.password;
    if (form.invalid || !current || next.length < 8) {
      form.form.markAllAsTouched();
      this.passwordError.set('Enter your current password and a new password of at least 8 characters.');
      return;
    }
    if (next !== confirm) {
      this.passwordError.set('The new passwords don\'t match.');
      return;
    }
    if (next === current) {
      this.passwordError.set('Choose a password different from your current one.');
      return;
    }

    this.changingPassword.set(true);
    try {
      await this.auth.changePassword(current, next);
      form.resetForm();
      this.password = { current: '', next: '', confirm: '' };
      this.passwordSuccess.set('Password changed.');
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : '';
      this.passwordError.set(
        code === 'auth/wrong-password' || code === 'auth/invalid-credential'
          ? 'Your current password is incorrect.'
          : code === 'auth/weak-password'
            ? 'The new password is too weak. Choose a stronger one.'
            : code === 'auth/too-many-requests'
              ? 'Too many attempts. Wait a moment and try again.'
              : 'The password wasn\'t changed. Check your connection and try again.',
      );
    } finally {
      this.changingPassword.set(false);
    }
  }

  private fill(record: UserProfile | null): void {
    this.profile.name = record?.name ?? this.account?.fullName ?? '';
    this.profile.email = record?.email ?? this.auth.currentUser()?.email ?? '';
    this.profile.phone = record?.phone ?? '';
  }
}
