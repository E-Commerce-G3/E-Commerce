import { isDevMode } from '@angular/core';

// Replace this development entry point with Abdallah's authenticated Firebase uid.
export function getCartTestUid(value: string | null): string {
  return isDevMode() && value && /^ahm0[23]-[a-zA-Z0-9-]{1,64}$/.test(value) ? value : '';
}

export function cartTestParams(customerId: string) {
  const testUid = getCartTestUid(customerId);
  return testUid ? { cartTestUid: testUid } : undefined;
}
