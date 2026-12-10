import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import type { User } from 'firebase/auth';
import { of } from 'rxjs';
import { AuthService, type SessionAccess } from '../../../services/auth';
import { Login } from './login';

const CUSTOMER_ACCESS = {
  user: { uid: 'customer-1' },
  account: { accountType: 'customer', status: 'active' },
  isAdmin: false,
} as unknown as SessionAccess;

class FakeAuthService {
  readonly currentUser = signal<User | null>(null);
  readonly deviceLocked = signal(false);
  readonly deviceUnlockEnabled = signal(false);
  readonly faceIdEnabled = signal(false);
  readonly faceIdLoginAvailable = signal(false);
  readonly faceIdSetupRequested = signal(false);
  readonly deviceUnlockAvailable = vi.fn().mockResolvedValue(false);
  readonly login = vi.fn<(email: string, password: string) => Promise<SessionAccess>>();
  readonly loginWithGoogle = vi.fn();
  readonly resetPassword = vi.fn<(email: string) => Promise<void>>();
  readonly sessionAccess = vi.fn();
  readonly needsAccountSetup = vi.fn().mockResolvedValue(false);
  readonly logout = vi.fn();
}

async function setup(query: Record<string, string> = {}) {
  TestBed.configureTestingModule({
    imports: [Login],
    providers: [
      provideRouter([]),
      { provide: AuthService, useClass: FakeAuthService },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(query)) } },
    ],
  });
  const fixture = TestBed.createComponent(Login);
  const auth = TestBed.inject(AuthService) as unknown as FakeAuthService;
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const navigateTo = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  await fixture.whenStable();
  return { fixture, auth, navigate, navigateTo };
}

function element(fixture: ComponentFixture<Login>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function type(fixture: ComponentFixture<Login>, selector: string, value: string): void {
  const input = element(fixture).querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
}

function click(fixture: ComponentFixture<Login>, text: string): void {
  const button = [...element(fixture).querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  if (!button) {
    throw new Error(`No button "${text}"`);
  }
  button.click();
}

async function settle(fixture: ComponentFixture<Login>): Promise<void> {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('Login page', () => {
  it('sends nothing and shows field errors when the form is invalid', async () => {
    const { fixture, auth } = await setup();
    click(fixture, 'Log in');
    await settle(fixture);

    expect(auth.login).not.toHaveBeenCalled();
    expect(element(fixture).textContent).toContain('Enter a valid email address.');
    expect(element(fixture).textContent).toContain('Enter your password.');
  });

  it('always offers Face ID and explains setup when this browser has none', async () => {
    const { fixture } = await setup();
    const faceLogin = [...element(fixture).querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === 'Log in with Face ID');
    expect(faceLogin).toBeTruthy();
    if (faceLogin!.disabled) {
      // No camera in this test browser: the reason shows under the button instead.
      expect(element(fixture).querySelector('#login-face-hint')?.textContent).toBeTruthy();
      return;
    }
    faceLogin!.click();
    await settle(fixture);
    expect(element(fixture).querySelector('#login-face-hint')?.textContent).toContain('Set up');
    expect(element(fixture).querySelector('app-face-capture')).toBeNull();
  });

  it('logs in with a valid form and goes to the role home page', async () => {
    const { fixture, auth, navigate } = await setup();
    auth.login.mockResolvedValue(CUSTOMER_ACCESS);
    type(fixture, '#login-email', '  sara@example.com ');
    type(fixture, '#login-password', 'secret123');
    click(fixture, 'Log in');
    await settle(fixture);

    expect(auth.login).toHaveBeenCalledWith('sara@example.com', 'secret123');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows a friendly message when Firebase rejects the credentials', async () => {
    const { fixture, auth } = await setup();
    auth.login.mockRejectedValue(new FirebaseError('auth/invalid-credential', 'raw firebase text'));
    type(fixture, '#login-email', 'sara@example.com');
    type(fixture, '#login-password', 'wrong-password');
    click(fixture, 'Log in');
    await settle(fixture);

    const alert = element(fixture).querySelector('.banner-error');
    expect(alert?.textContent).toContain('Wrong email or password.');
    expect(alert?.textContent).not.toContain('raw firebase text');
  });

  it('starts Google sign-in and sends a new Google user to finish registration', async () => {
    const { fixture, auth, navigateTo } = await setup();
    auth.loginWithGoogle.mockResolvedValue({ kind: 'needsRegistration' });
    click(fixture, 'Continue with Google');
    await settle(fixture);

    expect(auth.loginWithGoogle).toHaveBeenCalled();
    expect(navigateTo).toHaveBeenCalledWith(['/register'], { queryParams: { complete: 'google' } });
  });

  it('treats a closed Google window as a cancel, not an error', async () => {
    const { fixture, auth } = await setup();
    auth.loginWithGoogle.mockResolvedValue({ kind: 'cancelled' });
    click(fixture, 'Continue with Google');
    await settle(fixture);

    expect(element(fixture).querySelector('.banner-error')).toBeNull();
  });

  it('asks for the email before sending a reset link, then shows a neutral message', async () => {
    const { fixture, auth } = await setup();
    auth.resetPassword.mockResolvedValue();
    click(fixture, 'Forgot password?');
    await settle(fixture);
    expect(auth.resetPassword).not.toHaveBeenCalled();
    expect(element(fixture).querySelector('.banner-error')?.textContent).toContain('Enter your email address first');

    type(fixture, '#login-email', 'sara@example.com');
    click(fixture, 'Forgot password?');
    await settle(fixture);
    expect(auth.resetPassword).toHaveBeenCalledWith('sara@example.com');
    expect(element(fixture).textContent).toContain('If an account exists for this email, we sent a reset link.');
  });

  it('follows a safe internal returnUrl', async () => {
    const { fixture, auth, navigate } = await setup({ returnUrl: '/cart' });
    auth.login.mockResolvedValue(CUSTOMER_ACCESS);
    type(fixture, '#login-email', 'sara@example.com');
    type(fixture, '#login-password', 'secret123');
    click(fixture, 'Log in');
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith('/cart');
  });

  it('ignores an external returnUrl and uses the role home page', async () => {
    const { fixture, auth, navigate } = await setup({ returnUrl: '//evil.example.com' });
    auth.login.mockResolvedValue(CUSTOMER_ACCESS);
    type(fixture, '#login-email', 'sara@example.com');
    type(fixture, '#login-password', 'secret123');
    click(fixture, 'Log in');
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith('/');
  });
});
