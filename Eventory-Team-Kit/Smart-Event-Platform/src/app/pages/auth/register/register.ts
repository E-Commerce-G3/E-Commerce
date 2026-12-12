import { Component, computed, inject, signal, type OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { CategoryService } from '../../../services/categories-api';
import { cameraFaceIdUnavailableReason } from '../../../services/camera-face-id';
import {
  type AccountType,
  AuthService,
  homeForAccount,
  type CompanyDetails,
  type RegistrationResult,
} from '../../../services/auth';
import {
  friendlyAuthError,
  MIN_PASSWORD_LENGTH,
  PASSWORD_PATTERN,
  passwordStrength,
  safeReturnUrl,
  STRENGTH_SEGMENTS,
} from '../auth-helpers';
import { FaceCapture } from '../face-capture';
import { FaceIdIcon } from '../face-id-icon';

const NAME_MIN = 2;
const NAME_MAX = 100;
const COMPANY_NAME_MAX = 120;
const CITY_MAX = 80;
const DESCRIPTION_MIN = 10;
const DESCRIPTION_MAX = 500;
const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
const HTTPS_URL_PATTERN = /^https:\/\/\S+$/;
const CUSTOMER_STEPS = 2;
const BUSINESS_STEPS = 3;
const STRENGTH_METER_SEGMENTS = [1, 2, 3];

interface AccountChoice {
  value: AccountType;
  title: string;
  description: string;
  icon: 'person' | 'building' | 'sparkle';
}

const ACCOUNT_CHOICES: readonly AccountChoice[] = [
  { value: 'customer', title: 'Customer', description: 'Buy, rent and book for your events.', icon: 'person' },
  { value: 'company', title: 'Company', description: 'Sell or rent out your event equipment.', icon: 'building' },
  { value: 'serviceProvider', title: 'Service provider', description: 'Offer one service, such as photography or delivery.', icon: 'sparkle' },
];

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password');
  const confirm = group.get('confirmPassword');
  if (!password || !confirm || password.disabled) {
    return null;
  }
  return password.value === confirm.value ? null : { passwordMismatch: true };
}

/** Page 37 (P3 Abdallah). Steps: account type → details → company (companies and providers only). */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, FaceCapture, FaceIdIcon],
  templateUrl: './register.html',
  styleUrl: '../auth-form.css',
  styles: `
    .auth-card { inline-size: min(100%, 36rem); }

    .progress { display: grid; gap: var(--space-2); }
    .progress-bar { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: var(--space-2); }
    .progress-segment { block-size: 6px; border-radius: var(--radius-pill); background: var(--c-border); }
    .progress-segment.done { background: var(--c-text); }
    .progress-text { margin: 0; color: var(--c-muted); font-size: var(--text-sm); }

    .choices { display: grid; gap: var(--space-3); margin: 0; padding: 0; border: 0; }
    .choices legend { margin-block-end: var(--space-2); font-weight: 700; }
    .choice {
      position: relative;
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-4);
      border: 1px solid var(--c-border);
      border-radius: var(--radius-sm);
      cursor: pointer;
      transition: border-color var(--speed) var(--ease), background var(--speed) var(--ease);
    }
    .choice:has(input:checked) { border-color: var(--c-text); background: var(--surface-warm); box-shadow: 0 0 0 1px var(--c-text); }
    .choice:has(input:focus-visible) { outline: 2px solid var(--c-text); outline-offset: 2px; }
    .choice-icon { color: var(--c-text); }
    .choice strong { display: block; }
    .choice small { color: var(--c-muted); }
    .check {
      display: grid;
      place-items: center;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      min-block-size: 0;
      padding: 0;
      border: 2px solid var(--c-border);
      border-radius: 50%;
      color: transparent;
    }
    .choice:has(input:checked) .check { border-color: var(--c-text); background: var(--c-text); color: var(--c-surface); }
    .check svg { inline-size: 0.9rem; block-size: 0.9rem; fill: none; stroke: currentColor; stroke-width: 3; }

    .row { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
    .meter { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-1); }
    .meter span { block-size: 4px; border-radius: var(--radius-pill); background: var(--c-border); }
    .meter[data-strength='weak'] span.on { background: var(--c-danger); }
    .meter[data-strength='medium'] span.on { background: var(--c-warning); }
    .meter[data-strength='strong'] span.on { background: var(--c-success); }

    .actions { display: flex; gap: var(--space-3); }
    .actions .button { flex: 1; }
    /* Face ID (Eventory theme): a navy badge on the final step, and the opt-in as a card. */
    .done-panel { display: grid; justify-items: center; gap: var(--space-3); max-inline-size: 26rem; margin-inline: auto; text-align: center; }
    .done-panel .auth-subtitle { margin: 0 0 var(--space-2); }
    .face-badge {
      display: grid; place-items: center; inline-size: 72px; block-size: 72px; margin-block-end: var(--space-2);
      border-radius: 50%; background: var(--brand-navy); color: var(--brand-crimson-light);
      box-shadow: 0 0 0 8px color-mix(in oklab, var(--brand-navy), transparent 90%);
    }
    .face-badge.on { color: #5dd27a; }
    .face-option { padding: var(--space-3) var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-md); background: var(--surface-warm); transition: border-color var(--speed) var(--ease), background var(--speed) var(--ease); }
    .face-option:has(input:checked) { border-color: var(--brand-navy); background: color-mix(in oklab, var(--brand-navy), transparent 94%); }
    .face-option .field-hint { margin: var(--space-1) 0 0; padding-inline-start: calc(1.125rem + 22px + 2 * var(--space-3)); }
    .face-opt-in { display: flex; align-items: center; gap: var(--space-3); min-block-size: 44px; font-weight: 600; cursor: pointer; }
    .face-opt-in input { flex: none; inline-size: 1.125rem; block-size: 1.125rem; margin: 0; accent-color: var(--brand-navy); }
    .face-opt-in app-face-id-icon { color: var(--brand-navy); }

    @media (max-width: 480px) { .row { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { .choice { transition: none; } }
  `,
})
export class Register implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly choices = ACCOUNT_CHOICES;
  protected readonly meterSegments = STRENGTH_METER_SEGMENTS;
  protected readonly minPasswordLength = MIN_PASSWORD_LENGTH;

  protected readonly step = signal(1);
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly reviewPending = signal(false);
  protected readonly cameraIssue = cameraFaceIdUnavailableReason();
  protected readonly setUpFaceId = new FormControl({ value: false, disabled: !!this.cameraIssue }, { nonNullable: true });
  protected readonly faceSetup = signal(false);
  protected readonly faceEnrolled = signal(false);
  protected readonly captureFace = signal(false);
  /** Signed in with Google but no Eventory account yet: no email or password fields. */
  protected readonly completingGoogle = signal(false);

  protected readonly accountForm = new FormGroup({
    accountType: new FormControl<AccountType>('customer', { nonNullable: true }),
  });

  protected readonly detailsForm = new FormGroup(
    {
      fullName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(NAME_MIN), Validators.maxLength(NAME_MAX)],
      }),
      email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
      phone: new FormControl('', { nonNullable: true, validators: [Validators.pattern(PHONE_PATTERN)] }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH), Validators.pattern(PASSWORD_PATTERN)],
      }),
      confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: passwordsMatch },
  );

  protected readonly companyForm = new FormGroup({
    companyName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(COMPANY_NAME_MAX)],
    }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(CITY_MAX)] }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(DESCRIPTION_MIN), Validators.maxLength(DESCRIPTION_MAX)],
    }),
    logo: new FormControl('', { nonNullable: true, validators: [Validators.pattern(HTTPS_URL_PATTERN)] }),
    // Service providers only (integration 2026-12-09): the one service they offer.
    categoryId: new FormControl('', { nonNullable: true }),
  });

  /** Service categories from Ruaa's Administration API; null when they could not be loaded. */
  protected readonly serviceCategories = toSignal(
    inject(CategoryService)
      .getCategories()
      .pipe(
        map((categories) => categories.filter((c) => c.type === 'service' && c.id && c.name)),
        catchError(() => of(null)),
      ),
    { initialValue: [] },
  );

  private readonly accountType = toSignal(this.accountForm.controls.accountType.valueChanges, {
    initialValue: this.accountForm.controls.accountType.value,
  });
  private readonly password = toSignal(this.detailsForm.controls.password.valueChanges, { initialValue: '' });

  protected readonly isBusiness = computed(() => this.accountType() !== 'customer');
  protected readonly isProvider = computed(() => this.accountType() === 'serviceProvider');
  protected readonly totalSteps = computed(() => (this.isBusiness() ? BUSINESS_STEPS : CUSTOMER_STEPS));
  protected readonly isLastStep = computed(() => this.step() === this.totalSteps());
  protected readonly progress = computed(() =>
    Array.from({ length: this.totalSteps() }, (_, index) => index + 1 <= this.step()),
  );
  protected readonly strength = computed(() => passwordStrength(this.password()));
  protected readonly strengthFilled = computed(() => STRENGTH_SEGMENTS[this.strength()]);

  async ngOnInit(): Promise<void> {
    if (this.query().get('complete') !== 'google' || !(await this.auth.needsAccountSetup())) {
      return;
    }
    this.prepareGoogleDetails();
  }

  protected async registerWithGoogle(): Promise<void> {
    if (this.busy() || this.completingGoogle()) return;
    this.busy.set(true);
    this.errorMessage.set('');
    try {
      const result = await this.auth.loginWithGoogle();
      if (result.kind === 'needsRegistration') {
        this.prepareGoogleDetails();
      } else if (result.kind === 'signedIn') {
        await this.router.navigateByUrl(homeForAccount(result.access));
      }
    } catch (error) {
      this.errorMessage.set(friendlyAuthError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private prepareGoogleDetails(): void {
    const user = this.auth.currentUser();
    this.completingGoogle.set(true);
    this.detailsForm.patchValue({ fullName: user?.displayName ?? '', email: user?.email ?? '' });
    this.detailsForm.controls.email.disable();
    this.detailsForm.controls.password.disable();
    this.detailsForm.controls.confirmPassword.disable();
  }

  protected selectType(type: AccountType): void {
    this.accountForm.controls.accountType.setValue(type);
    const phone = this.detailsForm.controls.phone;
    // Companies and providers must be reachable by phone; customers may leave it empty.
    phone.setValidators(
      type === 'customer' ? [Validators.pattern(PHONE_PATTERN)] : [Validators.required, Validators.pattern(PHONE_PATTERN)],
    );
    phone.updateValueAndValidity();
    const category = this.companyForm.controls.categoryId;
    category.setValidators(type === 'serviceProvider' ? [Validators.required] : []);
    category.updateValueAndValidity();
  }

  /** Field errors appear once the field was touched or the user tried to continue. */
  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }

  protected showMismatch(): boolean {
    const confirm = this.detailsForm.controls.confirmPassword;
    return this.detailsForm.hasError('passwordMismatch') && (confirm.touched || this.submitted());
  }

  protected back(): void {
    this.errorMessage.set('');
    this.submitted.set(false);
    this.step.update((step) => Math.max(1, step - 1));
  }

  protected async next(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.errorMessage.set('');
    const current = this.currentForm();
    if (current.invalid) {
      this.submitted.set(true);
      current.markAllAsTouched();
      return;
    }
    this.submitted.set(false);
    if (!this.isLastStep()) {
      this.step.update((step) => step + 1);
      return;
    }
    await this.createAccount();
  }

  private currentForm(): FormGroup {
    if (this.step() === 1) {
      return this.accountForm;
    }
    if (this.step() === 2) {
      return this.detailsForm;
    }
    return this.companyForm;
  }

  private async createAccount(): Promise<void> {
    this.busy.set(true);
    try {
      const result = await this.sendRegistration();
      this.showResult(result);
    } catch (error) {
      this.errorMessage.set(friendlyAuthError(error));
      this.clearPasswords();
    } finally {
      this.busy.set(false);
    }
  }

  protected faceSetupFinished(): void {
    this.captureFace.set(false);
    this.faceEnrolled.set(true);
  }

  protected continueAfterRegistration(): Promise<boolean> {
    return this.router.navigateByUrl(safeReturnUrl(this.query().get('returnUrl')) ?? '/');
  }

  private sendRegistration(): Promise<RegistrationResult> {
    const accountType = this.accountForm.controls.accountType.value;
    const details = this.detailsForm.getRawValue();
    const company = this.companyForm.getRawValue();
    const business = accountType !== 'customer';
    const category =
      accountType === 'serviceProvider'
        ? this.serviceCategories()?.find((c) => c.id === company.categoryId)
        : undefined;
    const companyDetails: CompanyDetails | undefined = business
      ? {
          city: company.city.trim(),
          description: company.description.trim(),
          logo: company.logo.trim() || undefined,
          categoryId: category?.id,
          categoryName: category?.name,
        }
      : undefined;
    const shared = {
      accountType,
      fullName: details.fullName.trim(),
      phone: details.phone.trim() || undefined,
      companyName: business ? company.companyName.trim() : undefined,
      companyDetails,
      ...(this.setUpFaceId.value ? { setUpFaceId: true } : {}),
    };
    if (this.completingGoogle()) {
      return this.auth.completeRegistration(shared);
    }
    return this.auth.register({ ...shared, email: details.email.trim(), password: details.password });
  }

  private showResult(result: RegistrationResult): void {
    // A signed-in customer can finish a missing profile later from My Profile.
    if (result.signedIn) {
      this.clearPasswords();
      this.faceSetup.set(true);
      this.captureFace.set(this.setUpFaceId.value && !this.cameraIssue);
      return;
    }
    // Pending accounts are signed out, so submitting again safely retries the missing records.
    if (!result.profileSynced || result.companyProfile === 'pending') {
      const missing = result.profileSynced ? 'company listing' : 'profile';
      this.errorMessage.set(`Your account was saved, but the ${missing} hasn’t synced yet. Submit again to retry.`);
      this.clearPasswords();
      return;
    }
    this.reviewPending.set(result.status === 'pending');
  }

  private clearPasswords(): void {
    if (this.completingGoogle()) {
      return;
    }
    this.detailsForm.controls.password.reset();
    this.detailsForm.controls.confirmPassword.reset();
  }
}
