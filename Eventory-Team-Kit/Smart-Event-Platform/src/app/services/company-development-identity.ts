import { isDevMode } from '@angular/core';

export function testCompanyId(value: string | null): string {
  return isDevMode() && value && /^[\w-]{1,80}$/.test(value) ? value : '';
}

export function companyTestParams(value: string) {
  const id = testCompanyId(value);
  return id ? { inventoryTestCompany: id } : undefined;
}
