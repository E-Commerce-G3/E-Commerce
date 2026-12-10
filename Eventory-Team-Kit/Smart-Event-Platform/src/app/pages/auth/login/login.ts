import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, homeForAccount, type SessionAccess } from '../../../services/auth';
import { cameraFaceIdUnavailableReason, CameraFaceIdError } from '../../../services/camera-face-id';
import { PasskeyApi, PasskeyRequestError, type PasskeySummary } from '../../../services/passkey-api';
import { friendlyAuthError, safeReturnUrl } from '../auth-helpers';
import { FaceCapture } from '../face-capture';
import { FaceIdIcon } from '../face-id-icon';

const RESET_SENT_MESSAGE = 'If an account exists for this email, we sent a reset link.';

const REDIRECT_MESSAGES: Record<string, string> = {
  forbidden: 'Your current account does not have access to that page.',
  inactive: 'Your account is not active. Contact the Eventory team if you need help.',
  unavailable: 'We couldn’t check your access. Check your connection and try again.',
};

/** Page 36 (P3 Abdallah). All Firebase work goes through AuthService. */
@Component({
  selector: 'app-login',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, FaceCapture, FaceIdIcon],
  templateUrl: './login.html',
  styleUrl: '../auth-form.css',
  styles: `
    .forgot-row {
      display: flex;
      justify-content: flex-end;
      margin-block-start: calc(var(--space-2) * -1);
    }

    .or-divider {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: var(--space-3);
      color: var(--c-muted);
      font-size: var(--text-sm);
    }

    .or-divider::before,
    .or-divider::after {
      content: '';
      block-size: 1px;
      background: var(--c-border);
    }

    .google-logo {
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }

    .session-actions {
      display: grid;
      gap: var(--space-3);
    }

    .alt {
      display: grid;
      gap: var(--space-3);
    }

    /* Face ID (Eventory theme): a navy button on the login form, a settings card when signed in. */
    .face-login { border: 0; background: var(--brand-navy); color: var(--brand-on-navy); }
    .face-login:hover:not(:disabled) { background: color-mix(in oklab, var(--brand-navy), #fff 12%); }
    .face-login app-face-id-icon { color: var(--brand-crimson-light); }
    .face-hint { margin: 0; padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--surface-warm); color: var(--c-text); font-size: var(--text-sm); line-height: 1.5; }
    .face-card {
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--space-4);
      padding: var(--space-4) var(--space-5); border: 1px solid var(--c-border); border-radius: var(--radius-md); background: var(--surface-warm);
    }
    .face-badge { display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: var(--brand-navy); color: var(--brand-crimson-light); }
    .face-copy { display: grid; gap: 2px; }
    .face-copy h2 { display: flex; align-items: center; gap: var(--space-2); margin: 0; font-family: var(--font-display); font-size: var(--text-base); font-weight: 600; }
    .face-copy p { margin: 0; color: var(--c-muted); font-size: var(--text-sm); line-height: 1.5; }
    .face-state { padding: 2px 10px; border-radius: var(--radius-pill); background: var(--bg); color: var(--c-muted); font-size: var(--text-xs); font-weight: 600; }
    .face-card.on .face-state { background: color-mix(in oklab, var(--success), transparent 85%); color: var(--success); }
    .face-setup { inline-size: auto; min-block-size: 40px; padding-inline: var(--space-5); border-radius: var(--radius-pill); }
    @media (max-width: 480px) {
      .face-card { grid-template-columns: auto minmax(0, 1fr); }
      .face-card > button { grid-column: 1 / -1; }
      .face-setup { inline-size: 100%; }
    }
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly passkeys = inject(PasskeyApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  /** Guest checkout: "Create an account" keeps the page to return to (for example /payment). */
  protected readonly registerQuery = computed(() => {
    const returnUrl = safeReturnUrl(this.query().get('returnUrl'));
    return returnUrl ? { returnUrl } : {};
  });

  protected readonly currentUser = this.auth.currentUser;
  protected readonly deviceLocked = this.auth.deviceLocked;
  protected readonly deviceUnlockEnabled = this.auth.deviceUnlockEnabled;
  protected readonly faceIdEnabled = this.auth.faceIdEnabled;
  protected readonly faceIdLoginAvailable = this.auth.faceIdLoginAvailable;
  protected readonly faceIdSetupRequested = this.auth.faceIdSetupRequested;
  protected readonly cameraIssue = cameraFaceIdUnavailableReason();
  protected readonly faceCapture = signal<'enroll' | 'verify' | null>(null);
  /** Shown when Face ID is tried on a browser where it isn't set up yet. */
  protected readonly faceHint = signal(false);
  protected readonly deviceAvailable = signal<boolean | null>(null);
  protected readonly deviceBusy = signal(false);
  protected readonly passkeySupported = this.passkeys.supported();
  protected readonly passkeyAvailable = signal<boolean | null>(null);
  protected readonly loadingPasskeys = signal(false);
  protected readonly savedPasskeys = signal<PasskeySummary[]>([]);
  protected readonly passkeyToRemove = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly noticeMessage = signal('');
  private deviceOperation?: AbortController;

  constructor() {
    const health = new AbortController();
    inject(DestroyRef).onDestroy(() => {
      health.abort();
      this.deviceOperation?.abort();
    });
    void this.auth.deviceUnlockAvailable().then((available) => this.deviceAvailable.set(available));
    if (this.passkeySupported) {
      void this.passkeys.available(health.signal).then((available) => this.passkeyAvailable.set(available));
      effect((cleanup) => {
        const user = this.currentUser();
        this.savedPasskeys.set([]);
        this.passkeyToRemove.set(null);
        this.loadingPasskeys.set(false);
        if (!user || !this.passkeyAvailable()) return;
        const load = new AbortController();
        cleanup(() => load.abort());
        this.loadingPasskeys.set(true);
        void user.getIdToken().then((token) => this.passkeys.list(token, load.signal)).then((keys) => {
          if (!load.signal.aborted) this.savedPasskeys.set(keys);
        }).catch(() => {
          if (!load.signal.aborted) this.savedPasskeys.set([]);
        }).finally(() => {
          if (!load.signal.aborted) this.loadingPasskeys.set(false);
        });
      });
    }
  }

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  /** Field errors appear once the field was touched or the form was submitted. */
  protected showError(field: 'email' | 'password'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.submitted());
  }

  protected redirectMessage(): string {
    return REDIRECT_MESSAGES[this.query().get('reason') ?? ''] ?? '';
  }

  protected async submit(): Promise<void> {
    if (this.busy() || this.deviceBusy()) {
      return;
    }
    this.submitted.set(true);
    this.clearMessages();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.busy.set(true);
    try {
      const access = await this.auth.login(email.trim(), password);
      await this.goToDestination(access);
    } catch (error) {
      this.errorMessage.set(friendlyAuthError(error));
    } finally {
      this.form.controls.password.reset();
      this.busy.set(false);
    }
  }

  protected async loginWithGoogle(): Promise<void> {
    if (this.busy() || this.deviceBusy()) {
      return;
    }
    this.clearMessages();
    this.busy.set(true);
    try {
      const result = await this.auth.loginWithGoogle();
      if (result.kind === 'signedIn') {
        await this.goToDestination(result.access);
      } else if (result.kind === 'needsRegistration') {
        await this.router.navigate(['/register'], { queryParams: { complete: 'google' } });
      }
    } catch (error) {
      this.errorMessage.set(friendlyAuthError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async forgotPassword(): Promise<void> {
    if (this.busy() || this.deviceBusy()) {
      return;
    }
    this.clearMessages();
    const emailControl = this.form.controls.email;
    emailControl.markAsTouched();
    if (emailControl.invalid) {
      this.errorMessage.set('Enter your email address first, then choose “Forgot password?”.');
      return;
    }

    this.busy.set(true);
    try {
      await this.auth.resetPassword(emailControl.value.trim());
      this.noticeMessage.set(RESET_SENT_MESSAGE);
    } catch (error) {
      this.errorMessage.set(friendlyAuthError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async continueSession(): Promise<void> {
    this.clearMessages();
    try {
      const access = await this.auth.sessionAccess();
      if (access) {
        this.auth.dismissFaceIdSetup();
        await this.goToDestination(access);
        return;
      }
    } catch (error) {
      this.errorMessage.set(friendlyAuthError(error));
      return;
    }
    if (await this.auth.needsAccountSetup()) {
      await this.router.navigate(['/register'], { queryParams: { complete: 'google' } });
    }
  }

  protected async signOut(completely = false): Promise<void> {
    this.clearMessages();
    try {
      if (completely) await this.auth.signOut();
      else await this.auth.logout();
    } catch {
      this.errorMessage.set('Couldn’t sign out. Try again.');
    }
  }

  protected openFaceCapture(mode: 'enroll' | 'verify'): void {
    this.clearMessages();
    this.faceCapture.set(mode);
  }

  protected async finishFaceCapture(access: SessionAccess | null): Promise<void> {
    this.faceCapture.set(null);
    if (access) {
      await this.goToDestination(access);
    } else {
      this.noticeMessage.set('Face ID is on. After logging out, you can unlock this browser with your camera.');
    }
  }

  protected removeFaceId(): void {
    this.clearMessages();
    try {
      this.auth.removeFaceId();
      this.noticeMessage.set('Face ID is off on this browser.');
    } catch (error) {
      this.errorMessage.set(error instanceof CameraFaceIdError ? error.message : friendlyAuthError(error));
    }
  }

  protected enrollDevice(): void {
    void this.runDeviceAction(async (signal) => {
      const enrolled = await this.auth.enrollDeviceUnlock(signal);
      this.noticeMessage.set(enrolled ? 'Device unlock is on.' : 'Device unlock was not set up.');
    });
  }

  protected unlockDevice(): void {
    void this.runDeviceAction(async (signal) => {
      const access = await this.auth.unlockRememberedSession(signal);
      if (access) {
        await this.goToDestination(access);
      } else {
        this.errorMessage.set('Couldn’t verify this device. Try again or log in another way.');
      }
    });
  }

  protected disableDevice(): void {
    void this.runDeviceAction(async (signal) => {
      await this.auth.disableDeviceUnlock(signal);
      this.noticeMessage.set('Device unlock is off.');
    });
  }

  protected lockDevice(): void {
    this.clearMessages();
    this.auth.lockDeviceSession();
  }

  protected cancelDeviceAction(): void {
    this.deviceOperation?.abort();
  }

  protected loginWithPasskey(): void {
    void this.runDeviceAction(async (signal) => {
      const token = await this.passkeys.login(signal);
      signal.throwIfAborted();
      await this.goToDestination(await this.auth.signInWithPasskey(token));
    });
  }

  protected addPasskey(): void {
    void this.runDeviceAction(async (signal) => {
      const user = this.currentUser();
      if (!user) return;
      const keys = await this.passkeys.enroll(await user.getIdToken(), signal);
      if (this.currentUser() === user) {
        this.savedPasskeys.set(keys);
        this.noticeMessage.set('Passkey added. You can use it after signing out.');
      }
    });
  }

  protected removePasskey(id: string): void {
    void this.runDeviceAction(async (signal) => {
      const user = this.currentUser();
      if (!user) return;
      const keys = await this.passkeys.remove(await user.getIdToken(), id, signal);
      if (this.currentUser() === user) {
        this.savedPasskeys.set(keys);
        this.passkeyToRemove.set(null);
        this.noticeMessage.set('Passkey removed from Eventory.');
      }
    });
  }

  private async runDeviceAction(action: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (this.deviceBusy() || this.busy()) return;
    const operation = new AbortController();
    this.deviceOperation = operation;
    this.clearMessages();
    this.deviceBusy.set(true);
    try {
      await action(operation.signal);
    } catch (error) {
      if (operation.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        this.noticeMessage.set('Device verification cancelled.');
      } else if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.noticeMessage.set('Device verification was interrupted or unavailable. Try again or use your normal login.');
      } else {
        this.errorMessage.set(error instanceof PasskeyRequestError ? error.message : friendlyAuthError(error));
      }
    } finally {
      this.deviceOperation = undefined;
      this.deviceBusy.set(false);
    }
  }

  private async goToDestination(access: SessionAccess): Promise<void> {
    if (!this.cameraIssue && this.faceIdSetupRequested()) {
      this.noticeMessage.set('Your account is active. You can now set up Face ID on this browser.');
      return;
    }
    const returnUrl = safeReturnUrl(this.query().get('returnUrl'));
    const forbidden = this.query().get('reason') === 'forbidden';
    const destination = returnUrl && !forbidden ? returnUrl : homeForAccount(access);
    await this.router.navigateByUrl(destination);
  }

  private clearMessages(): void {
    this.errorMessage.set('');
    this.noticeMessage.set('');
  }
}
