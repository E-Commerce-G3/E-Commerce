// Checkout adds a 15% delivery fee to the base subtotal. Helpers below also read legacy amounts
// that were stored with delivery already included.
import type { Product } from '../models/product';

export const DELIVERY_SHARE_RATE = 0.15;

/** Calculates the delivery fee from a merchandise subtotal already rounded to fils. */
export function deliveryFeeFils(subtotalFils: number): number {
  return Math.round(subtotalFils * DELIVERY_SHARE_RATE);
}

const FILS = 1000;
const round = (jod: number) => Math.round(jod * FILS) / FILS;
const isPrice = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** What a customer pays for a company's base price, rounded to fils. */
export function customerPrice(base: number): number {
  return round(base * (1 + DELIVERY_SHARE_RATE));
}

/** The company's part of an amount a customer paid (the base price before the delivery share). */
export function companyShare(customerAmount: number): number {
  return round(customerAmount / (1 + DELIVERY_SHARE_RATE));
}

/** Records dated before this day were priced without the delivery share (and had flat fees). */
export const DELIVERY_PRICING_SINCE = '2026-12-09';

/** The company's part of a recorded amount: the full amount for records before the change. */
export function companyShareOn(customerAmount: number, date: string | undefined): number {
  return (date ?? '').slice(0, 10) >= DELIVERY_PRICING_SINCE ? companyShare(customerAmount) : customerAmount;
}

/** The delivery partner's part of an amount a customer paid. */
export function deliveryShare(customerAmount: number): number {
  return round(customerAmount - companyShare(customerAmount));
}

type PriceFields = Pick<Product, 'salePrice' | 'dailyRentalPrice' | 'weeklyRentalPrice'>;

/** A copy of the product with customer prices. Missing or invalid prices stay as they are. */
export function withCustomerPrices<T extends Partial<PriceFields>>(product: T): T {
  const copy = { ...product };
  for (const field of ['salePrice', 'dailyRentalPrice', 'weeklyRentalPrice'] as const) {
    const value = copy[field];
    if (isPrice(value)) (copy as Partial<PriceFields>)[field] = customerPrice(value);
  }
  return copy;
}
