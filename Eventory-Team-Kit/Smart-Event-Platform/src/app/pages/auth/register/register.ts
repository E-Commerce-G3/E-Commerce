import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import { type AccountType, AccountAccessError, AuthService } from '../../../services/auth';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: '../auth-form.css',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly builder = inject(FormBuilder).nonNullable;

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly form = this.builder.group({
    accountType: this.builder.control<AccountType>('customer'),
    fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    companyName: ['', Validators.maxLength(120)],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.pattern(/^\+?[0-9]{7,15}$/)],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
  }, {
    validators: (form) => {
      const value = form.value;
      const errors: Record<string, boolean> = {};
      if (value.fullName?.length && value.fullName.trim().length < 2) {
        errors['invalidName'] = true;
      }
      if (value.accountType !== 'customer' && !value.companyName?.trim()) {
        errors['companyRequired'] = true;
      }
      if (value.password !== value.confirmPassword) {
        errors['passwordMismatch'] = true;
      }
      return Object.keys(errors).length ? errors : null;
    },
  });

  protected async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    const value = this.form.getRawValue();

    try {
      const { status, profileSynced, companyProfile } = await this.auth.register({
        accountType: value.accountType,
        fullName: value.fullName.trim(),
        email: value.email.trim(),
        password: value.password,
        phone: value.phone.trim() || undefined,
        companyName: value.accountType === 'customer' ? undefined : value.companyName.trim(),
      });
      const accountMessage = status === 'pending'
        ? 'Account created. You can log in after an administrator approves it.'
        : 'Your account is ready. You can log in now.';
      if (!profileSynced || companyProfile === 'pending') {
        const pending = !profileSynced ? 'profile' : 'company listing';
        this.error.set(
          `Your account was saved. The ${pending} hasn’t synced yet. Enter your password again to retry.`,
        );
        this.form.controls.password.reset();
        this.form.controls.confirmPassword.reset();
        return;
      }
      this.success.set(accountMessage);
      this.form.reset();
    } catch (error) {
      if (error instanceof AccountAccessError) {
        this.error.set(error.message);
      } else if (error instanceof FirebaseError && error.code === 'auth/weak-password') {
        this.error.set('Choose a stronger password and try again.');
      } else {
        this.error.set('We couldn’t finish registration. Check your details and connection and try again.');
      }
      this.form.controls.password.reset();
      this.form.controls.confirmPassword.reset();
    } finally {
      this.busy.set(false);
    }
  }
}
