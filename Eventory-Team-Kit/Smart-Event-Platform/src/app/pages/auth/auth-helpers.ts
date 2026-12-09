// Shared helpers for the Login (36) and Register (37) pages. Plain functions so they are easy to test.
import { FirebaseError } from 'firebase/app';
import { AccountAccessError } from '../../services/auth';

const FRIENDLY_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled. Contact the Eventory team.',
  'auth/user-token-expired': 'Your session expired. Log in again.',
  'auth/invalid-user-token': 'Your session expired. Log in again.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': 'Check your internet connection and try again.',
  'auth/email-already-in-use': 'An account with this email already exists. Log in instead.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not turned on yet.',
  'auth/account-exists-with-different-credential': 'This email already has a password account. Log in with your password.',
  'auth/unauthorized-domain': 'Google sign-in is not allowed on this website address yet.',
};

const FALLBACK_MESSAGE = 'Something went wrong. Check your connection and try again.';

/** Turns Firebase and account errors into short messages people can act on. */
export function friendlyAuthError(error: unknown): string {
  if (error instanceof AccountAccessError) {
    return error.message;
  }
  if (error instanceof FirebaseError) {
    return FRIENDLY_MESSAGES[error.code] ?? FALLBACK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}

const AUTH_PAGES = /^\/(login|register)(?:[/?#;]|$)/;

/**
 * Accepts only internal paths ("/..." but not "//host" or backslash tricks), and never the auth
 * pages themselves, so a crafted link cannot send someone to another site after logging in.
 */
export function safeReturnUrl(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null;
  }
  if (AUTH_PAGES.test(value)) {
    return null;
  }
  return value;
}

export const MIN_PASSWORD_LENGTH = 8;
const LONG_PASSWORD_LENGTH = 12;
const STRONG_POINTS = 4;
const MEDIUM_POINTS = 2;

/** At least one letter and one number (the length is checked separately, for a clearer message). */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).+$/;

export type PasswordStrength = 'weak' | 'medium' | 'strong';

/** One point each: minimum length, letters and numbers, long, mixed case or a symbol. */
export function passwordStrength(password: string): PasswordStrength {
  const checks = [
    password.length >= MIN_PASSWORD_LENGTH,
    /[A-Za-z]/.test(password) && /\d/.test(password),
    password.length >= LONG_PASSWORD_LENGTH,
    /[^A-Za-z0-9]/.test(password) || (/[a-z]/.test(password) && /[A-Z]/.test(password)),
  ];
  const points = checks.filter(Boolean).length;
  if (points >= STRONG_POINTS) {
    return 'strong';
  }
  if (points >= MEDIUM_POINTS) {
    return 'medium';
  }
  return 'weak';
}

/** How many of the three meter segments are filled for each strength. */
export const STRENGTH_SEGMENTS: Record<PasswordStrength, number> = { weak: 1, medium: 2, strong: 3 };
