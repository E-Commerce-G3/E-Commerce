import { FirebaseError } from 'firebase/app';
import { AccountAccessError } from '../../services/auth';
import { friendlyAuthError, passwordStrength, safeReturnUrl } from './auth-helpers';

describe('safeReturnUrl', () => {
  it('accepts internal paths', () => {
    expect(safeReturnUrl('/cart')).toBe('/cart');
    expect(safeReturnUrl('/account/orders?page=2')).toBe('/account/orders?page=2');
  });

  it('rejects external, protocol-relative and auth-page targets', () => {
    expect(safeReturnUrl('https://evil.example.com')).toBeNull();
    expect(safeReturnUrl('//evil.example.com')).toBeNull();
    expect(safeReturnUrl('/\\evil.example.com')).toBeNull();
    expect(safeReturnUrl('/login')).toBeNull();
    expect(safeReturnUrl('/register?x=1')).toBeNull();
    expect(safeReturnUrl(null)).toBeNull();
  });
});

describe('passwordStrength', () => {
  it('labels passwords as weak, medium or strong', () => {
    expect(passwordStrength('abc')).toBe('weak');
    expect(passwordStrength('abcdefg1')).toBe('medium');
    expect(passwordStrength('Abcdefghij12!')).toBe('strong');
  });
});

describe('friendlyAuthError', () => {
  it('maps Firebase codes to short messages', () => {
    expect(friendlyAuthError(new FirebaseError('auth/wrong-password', 'x'))).toBe('Wrong email or password.');
    expect(friendlyAuthError(new FirebaseError('auth/too-many-requests', 'x'))).toContain('Too many attempts');
  });

  it('keeps account access messages and hides unknown errors', () => {
    expect(friendlyAuthError(new AccountAccessError('Your account is suspended.'))).toBe('Your account is suspended.');
    expect(friendlyAuthError(new Error('stack trace'))).not.toContain('stack trace');
  });
});
