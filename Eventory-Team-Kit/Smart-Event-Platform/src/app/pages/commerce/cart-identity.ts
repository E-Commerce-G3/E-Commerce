import { Injector, inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import type { AuthService } from '../../services/auth';

// Customer routes run Abdallah's customerGuard before resolving their owner.
export const commerceCustomerId: ResolveFn<string> = async () => {
  const injector = inject(Injector);
  const { AuthService } = await import('../../services/auth');
  return (await injector.get(AuthService).ready())?.uid ?? '';
};

export async function requireCustomerSession(auth: AuthService, customerId: string): Promise<void> {
  const access = await auth.sessionAccess();
  if (!customerId || access?.account?.accountType !== 'customer' || access.user.uid !== customerId) {
    throw new Error('Your customer session changed. Sign in again before continuing.');
  }
}
