import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AccountAccessError, AuthService, homeForAccount } from '../../../services/auth';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: '../auth-form.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly currentUser = this.auth.currentUser;
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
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
    this.message.set('');
    const { email, password } = this.form.getRawValue();

    try {
      const access = await this.auth.signIn(email.trim(), password);
      const returnUrl = this.query().get('returnUrl') ?? '';
      const isInternal = returnUrl.startsWith('/') && !returnUrl.startsWith('//')
        && !returnUrl.includes('\\') && !/^\/(login|register)(?:[/?#;]|$)/.test(returnUrl);
      const destination = isInternal && this.query().get('reason') !== 'forbidden'
        ? returnUrl
        : homeForAccount(access);
      await this.router.navigateByUrl(destination);
    } catch (error) {
      this.message.set(
        error instanceof AccountAccessError
          ? error.message
          : 'We couldn’t log you in. Check your email, password, and connection, then try again.',
      );
    } finally {
      this.form.controls.password.reset();
      this.busy.set(false);
    }
  }

  protected async continueSession(): Promise<void> {
    try {
      const access = await this.auth.sessionAccess();
      if (access) {
        await this.router.navigateByUrl(homeForAccount(access));
      }
    } catch (error) {
      this.message.set(error instanceof AccountAccessError ? error.message : 'Couldn’t check your session. Try again.');
    }
  }

  protected async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
      this.message.set('');
    } catch {
      this.message.set('Couldn’t sign out. Try again.');
    }
  }

  protected redirectMessage(): string {
    switch (this.query().get('reason')) {
      case 'forbidden': return 'Your current account does not have access to that page.';
      case 'inactive': return 'Your account is not active. Contact the Eventory team if you need help.';
      case 'unavailable': return 'We couldn’t check your access. Check your connection and try again.';
      default: return '';
    }
  }
}
