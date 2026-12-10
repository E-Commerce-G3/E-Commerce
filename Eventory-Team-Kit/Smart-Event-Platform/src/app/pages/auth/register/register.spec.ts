import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import type { User } from 'firebase/auth';
import { of } from 'rxjs';
import { afterEach, vi } from 'vitest';
import { AuthService, type RegistrationResult } from '../../../services/auth';
import { CategoryService } from '../../../services/categories-api';
import { Register } from './register';

afterEach(() => vi.unstubAllGlobals());

const CUSTOMER_RESULT: RegistrationResult = {
  status: 'active',
  profileSynced: true,
  companyProfile: 'not-required',
  signedIn: true,
};
const COMPANY_RESULT: RegistrationResult = {
  status: 'pending',
  profileSynced: true,
  companyProfile: 'synced',
  signedIn: false,
};

class FakeAuthService {
  readonly currentUser = signal<User | null>(null);
  readonly register = vi.fn<(input: unknown) => Promise<RegistrationResult>>();
  readonly completeRegistration = vi.fn();
  readonly needsAccountSetup = vi.fn().mockResolvedValue(false);
}

async function setup() {
  TestBed.configureTestingModule({
    imports: [Register],
    providers: [
      provideRouter([]),
      { provide: AuthService, useClass: FakeAuthService },
      { provide: CategoryService, useValue: { getCategories: () => of([]) } },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } },
    ],
  });
  const fixture = TestBed.createComponent(Register);
  const auth = TestBed.inject(AuthService) as unknown as FakeAuthService;
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  await settle(fixture);
  return { fixture, auth, navigate };
}

function page(fixture: ComponentFixture<Register>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

async function settle(fixture: ComponentFixture<Register>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

function type(fixture: ComponentFixture<Register>, selector: string, value: string): void {
  const field = page(fixture).querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));
}

async function chooseType(fixture: ComponentFixture<Register>, title: string): Promise<void> {
  const card = [...page(fixture).querySelectorAll('label.choice')].find((c) => c.textContent?.includes(title))!;
  card.querySelector('input')!.click();
  await settle(fixture);
}

async function press(fixture: ComponentFixture<Register>, text: string): Promise<void> {
  const button = [...page(fixture).querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  if (!button) {
    throw new Error(`No button "${text}"`);
  }
  button.click();
  await settle(fixture);
}

async function fillDetails(fixture: ComponentFixture<Register>, phone = ''): Promise<void> {
  type(fixture, '#register-name', 'Sara Ahmad');
  type(fixture, '#register-email', 'sara@example.com');
  type(fixture, '#register-phone', phone);
  type(fixture, '#register-password', 'Event2026x');
  type(fixture, '#register-confirm', 'Event2026x');
  await settle(fixture);
}

function segments(fixture: ComponentFixture<Register>): number {
  return page(fixture).querySelectorAll('.progress-segment').length;
}

describe('Register page', () => {
  it('has 2 steps for a customer and 3 for a company', async () => {
    const { fixture } = await setup();
    expect(segments(fixture)).toBe(2);
    expect(page(fixture).textContent).toContain('Step 1 of 2');

    await chooseType(fixture, 'Company');
    expect(segments(fixture)).toBe(3);
    expect(page(fixture).textContent).toContain('Step 1 of 3');
  });

  it('sends nothing and stays on the details step when the input is wrong', async () => {
    const { fixture, auth } = await setup();
    await press(fixture, 'Next');
    type(fixture, '#register-email', 'not-an-email');
    await press(fixture, 'Create account');

    expect(auth.register).not.toHaveBeenCalled();
    expect(page(fixture).textContent).toContain('Step 2 of 2');
    expect(page(fixture).textContent).toContain('Enter a valid email address.');
    expect(page(fixture).textContent).toContain('Use at least 8 characters with letters and numbers.');
  });

  it('shows a message when the two passwords differ', async () => {
    const { fixture, auth } = await setup();
    await press(fixture, 'Next');
    await fillDetails(fixture);
    type(fixture, '#register-confirm', 'Different123');
    await press(fixture, 'Create account');

    expect(page(fixture).textContent).toContain('The two passwords are not the same.');
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('labels the password strength', async () => {
    const { fixture } = await setup();
    await press(fixture, 'Next');
    type(fixture, '#register-password', 'abc');
    await settle(fixture);
    expect(page(fixture).textContent).toContain('Password strength: weak');

    type(fixture, '#register-password', 'abcdefg1');
    await settle(fixture);
    expect(page(fixture).textContent).toContain('Password strength: medium');

    type(fixture, '#register-password', 'Abcdefghij12!');
    await settle(fixture);
    expect(page(fixture).textContent).toContain('Password strength: strong');
  });

  it('offers Face ID before and after creating a customer account', async () => {
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('navigator', { userAgent: navigator.userAgent, mediaDevices: { getUserMedia: vi.fn() } });
    const { fixture, auth, navigate } = await setup();
    auth.register.mockResolvedValue(CUSTOMER_RESULT);
    await press(fixture, 'Next');
    const choice = page(fixture).querySelector<HTMLInputElement>('[aria-describedby="register-face-hint"]');
    expect(choice?.disabled).toBe(false);
    await fillDetails(fixture);
    await press(fixture, 'Create account');

    expect(auth.register).toHaveBeenCalledWith(
      expect.objectContaining({ accountType: 'customer', email: 'sara@example.com', password: 'Event2026x' }),
    );
    expect(page(fixture).textContent).toContain('Your account is ready');
    expect(page(fixture).textContent).toContain('Set up Face ID');
    expect(navigate).not.toHaveBeenCalled();
    await press(fixture, 'Continue without Face ID');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows the Face ID choice and explains camera restrictions on an insecure connection', async () => {
    vi.stubGlobal('isSecureContext', false);
    const { fixture } = await setup();
    await press(fixture, 'Next');
    const choice = page(fixture).querySelector<HTMLInputElement>('[aria-describedby="register-face-hint"]');
    expect(choice?.disabled).toBe(true);
    expect(page(fixture).textContent).toContain('Open Eventory over HTTPS or localhost');
  });

  it('requires a phone for a company and shows the admin review message', async () => {
    const { fixture, auth } = await setup();
    auth.register.mockResolvedValue(COMPANY_RESULT);
    await chooseType(fixture, 'Company');
    await press(fixture, 'Next');
    await fillDetails(fixture);
    await press(fixture, 'Next');
    expect(page(fixture).textContent).toContain('Enter a phone number for your business.');

    type(fixture, '#register-phone', '0791234567');
    await press(fixture, 'Next');
    expect(page(fixture).textContent).toContain('Step 3 of 3');

    type(fixture, '#register-company', 'Cedar Events');
    type(fixture, '#register-city', 'Amman');
    type(fixture, '#register-description', 'Weddings and conferences.');
    await press(fixture, 'Create account');

    expect(auth.register).toHaveBeenCalledWith(
      expect.objectContaining({
        accountType: 'company',
        companyName: 'Cedar Events',
        companyDetails: { city: 'Amman', description: 'Weddings and conferences.', logo: undefined },
      }),
    );
    expect(page(fixture).textContent).toContain('Thanks! An admin will review your account.');
  });

  it('rejects a logo link that is not https', async () => {
    const { fixture, auth } = await setup();
    await chooseType(fixture, 'Service provider');
    await press(fixture, 'Next');
    await fillDetails(fixture, '0791234567');
    await press(fixture, 'Next');
    type(fixture, '#register-company', 'Lantern Table');
    type(fixture, '#register-city', 'Irbid');
    type(fixture, '#register-description', 'Catering for every event.');
    type(fixture, '#register-logo', 'http://example.com/logo.png');
    await press(fixture, 'Create account');

    expect(auth.register).not.toHaveBeenCalled();
    expect(page(fixture).textContent).toContain('The logo link must start with https://.');
  });
});
