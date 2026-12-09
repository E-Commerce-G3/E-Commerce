export const demoUsdPerJod = 1.41;
export const stripeReferencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type StripeCurrency = 'JOD' | 'USD';

export function stripeMinor(fils: number, currency: StripeCurrency): number {
  return currency === 'JOD' ? fils : Math.floor((fils * 141 + 500) / 1000);
}

export function stripeQuote(originalFils: number) {
  // This Stripe account accepts JOD amounts divisible by ten fils.
  const paymentCurrency: StripeCurrency = originalFils % 10 === 0 ? 'JOD' : 'USD';
  return { originalFils, paymentCurrency, paymentMinor: stripeMinor(originalFils, paymentCurrency) };
}

export function stripeDisplayAmount(quote: { paymentCurrency: StripeCurrency; paymentMinor: number }): number {
  return quote.paymentMinor / (quote.paymentCurrency === 'JOD' ? 1000 : 100);
}

export type StripeCheckoutResult =
  | ({ kind: 'open'; reference: string; url: string } & ReturnType<typeof stripeQuote>)
  | { kind: 'cancelled'; reference: string }
  | { kind: 'complete'; reference: string; orderIds: string[]; cartNeedsReview: boolean };

export function stripeAttemptKey(uid: string): string {
  return 'eventory-stripe-attempt:' + uid;
}

export function isStripeCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.origin === 'https://checkout.stripe.com' && /^\/[cg]\/pay\/cs_test_[A-Za-z0-9_]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}
