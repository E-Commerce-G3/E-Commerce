import { Injector, inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';

// The parent companyGuard checks the Firebase role and account status first.
export const commerceCompanyId: ResolveFn<string> = async () => {
  const injector = inject(Injector);
  const { CurrentCompany } = await import('../../shared/current-company');
  return (await injector.get(CurrentCompany).id()) ?? '';
};
