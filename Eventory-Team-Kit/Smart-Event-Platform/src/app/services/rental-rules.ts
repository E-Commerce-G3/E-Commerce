import { IsoDate, Rental, RentalStatus } from '../models/rental';
import { type AvailabilityWindow, windowAllows } from './product-availability';

/**
 * Rental pricing and availability rules (GHA-02, owner: Ghaith, P2).
 * Pure functions, no HTTP: pages 11, 12, 43, 47 use them, and Ahmad's inventory (44)
 * must count rented stock with the same rule (BLOCKING_STATUSES below).
 *
 * Rules decided by Ghaith (2026-12-08), see tasks/ghaith.md → GHA-02 → Rules:
 * 1. Days are inclusive: Dec 20 → Dec 22 = 3 days; start = end is 1 day.
 * 2. Weekly price: full weeks × weeklyRentalPrice + leftover days × dailyRentalPrice
 *    (daily only when there is no weekly price).
 * 3. Flat delivery fee and a refundable deposit (% of the rental cost), constants below.
 *    Integration 2026-12-09: delivery is paid through the 15% included in rental prices
 *    (delivery-pricing.ts), so the flat fee is 0.
 * 4. Early return: the customer pays only the days used (start → return date, inclusive).
 */

/** Flat delivery fee per rental, JOD. */
export const RENTAL_DELIVERY_FEE = 0;
/** Refundable deposit as a share of the rental cost. */
export const RENTAL_DEPOSIT_RATE = 0.2;
/** Statuses that hold stock for their whole period (approve re-checks pending requests). */
export const BLOCKING_STATUSES: readonly RentalStatus[] = ['approved', 'delivered'];

/** The product fields the rules need (subset of Saif's `products`). */
export interface RentalPrices {
  dailyRentalPrice?: number | null;
  weeklyRentalPrice?: number | null;
}

export interface RentalRequest {
  startDate: IsoDate;
  endDate: IsoDate;
  quantity: number;
}

export type RentalRequestError =
  | 'invalidStartDate'
  | 'invalidEndDate'
  | 'startInPast'
  | 'endBeforeStart'
  | 'invalidQuantity'
  | 'beforeAvailable'
  | 'afterAvailable';

export interface RentalQuote {
  days: number;
  weeks: number;
  extraDays: number;
  /** Price × duration × quantity, before fees (brief example: 60 JOD). */
  rentalCost: number;
  deliveryFee: number;
  deposit: number;
  /** Rental cost + delivery fee. Stored as `rentals.totalPrice`. */
  totalPrice: number;
  /** totalPrice + refundable deposit: what the customer pays up front. */
  totalDue: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses `YYYY-MM-DD` as a UTC date; null for wrong format or impossible dates (Feb 30). */
export function parseIsoDate(value: string | null | undefined): Date | null {
  const match = ISO_DATE.exec(value ?? '');
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date
    : null;
}

export function toIsoDate(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

/** Today's date on this device, as `YYYY-MM-DD`. */
export function todayIso(now = new Date()): IsoDate {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** Inclusive day count: Dec 20 → Dec 22 = 3. Returns 0 when invalid or end is before start. */
export function rentalDays(startDate: IsoDate, endDate: IsoDate): number {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (!start || !end || end < start) return 0;
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
}

/**
 * Returns every problem with the request (empty array when valid). With the product's
 * availability window (integration 2026-12-09), the rental must start on or after its first day
 * and end on or before its last day.
 */
export function validateRentalRequest(
  request: RentalRequest,
  today: IsoDate = todayIso(),
  window?: AvailabilityWindow,
): RentalRequestError[] {
  const errors: RentalRequestError[] = [];
  const start = parseIsoDate(request.startDate);
  const end = parseIsoDate(request.endDate);
  if (!start) errors.push('invalidStartDate');
  if (!end) errors.push('invalidEndDate');
  if (start && start < (parseIsoDate(today) as Date)) errors.push('startInPast');
  if (start && end && end < start) errors.push('endBeforeStart');
  if (!Number.isInteger(request.quantity) || request.quantity < 1) errors.push('invalidQuantity');
  if (window && start && !windowAllows(window, request.startDate)) errors.push('beforeAvailable');
  if (window && end && !windowAllows({ from: null, until: window.until }, request.endDate)) {
    errors.push('afterAvailable');
  }
  return errors;
}

/** True when the product can be rented (has a positive daily price). */
export function isRentable(prices: RentalPrices): boolean {
  return typeof prices.dailyRentalPrice === 'number' && prices.dailyRentalPrice > 0;
}

/** Rental cost before fees. Throws if the product has no daily rental price. */
export function rentalCost(prices: RentalPrices, days: number, quantity: number) {
  if (!isRentable(prices)) throw new Error('This product has no rental price.');
  const daily = prices.dailyRentalPrice as number;
  const weekly = prices.weeklyRentalPrice;
  const hasWeekly = typeof weekly === 'number' && weekly > 0;
  const weeks = hasWeekly ? Math.floor(days / 7) : 0;
  const extraDays = days - weeks * 7;
  const perUnit = weeks * (hasWeekly ? weekly : 0) + extraDays * daily;
  return { weeks, extraDays, cost: roundJod(perUnit * quantity) };
}

/** Full price breakdown for a valid request. */
export function quoteRental(prices: RentalPrices, request: RentalRequest): RentalQuote {
  const days = rentalDays(request.startDate, request.endDate);
  const { weeks, extraDays, cost } = rentalCost(prices, days, request.quantity);
  const deposit = roundJod(cost * RENTAL_DEPOSIT_RATE);
  const totalPrice = roundJod(cost + RENTAL_DELIVERY_FEE);
  return {
    days,
    weeks,
    extraDays,
    rentalCost: cost,
    deliveryFee: RENTAL_DELIVERY_FEE,
    deposit,
    totalPrice,
    totalDue: roundJod(totalPrice + deposit),
  };
}

/**
 * Early return: new totalPrice for the days actually used (start → returnDate, inclusive)
 * plus the delivery fee. The deposit is unchanged (refunded separately).
 */
export function earlyReturnTotalPrice(
  prices: RentalPrices,
  rental: Pick<Rental, 'startDate' | 'endDate' | 'quantity'>,
  returnDate: IsoDate,
): number {
  const usedDays = rentalDays(rental.startDate, returnDate);
  const plannedDays = rentalDays(rental.startDate, rental.endDate);
  if (usedDays < 1 || usedDays > plannedDays) {
    throw new Error('Return date must be between the start and end dates.');
  }
  return roundJod(rentalCost(prices, usedDays, rental.quantity).cost + RENTAL_DELIVERY_FEE);
}

/**
 * Smallest number of units free on any day of the period, given the product's stock and
 * its existing rentals. Only BLOCKING_STATUSES hold stock. Pass `ignoreRentalId` when
 * approving a pending request so it doesn't count against itself.
 */
export function availableQuantity(
  stock: number,
  rentals: readonly Rental[],
  startDate: IsoDate,
  endDate: IsoDate,
  ignoreRentalId?: string,
): number {
  const days = rentalDays(startDate, endDate);
  if (days === 0) return 0;
  const start = (parseIsoDate(startDate) as Date).getTime();
  const holding = rentals.filter(
    (r) => BLOCKING_STATUSES.includes(r.status) && r.id !== ignoreRentalId,
  );
  let minimum = stock;
  for (let i = 0; i < days; i++) {
    const day = toIsoDate(new Date(start + i * DAY_MS));
    const used = holding
      .filter((r) => r.startDate <= day && day <= r.endDate)
      .reduce((sum, r) => sum + r.quantity, 0);
    minimum = Math.min(minimum, stock - used);
  }
  return Math.max(0, minimum);
}

/** True when `quantity` units are free on every day of the request. */
export function isAvailable(
  stock: number,
  rentals: readonly Rental[],
  request: RentalRequest,
  ignoreRentalId?: string,
): boolean {
  return (
    availableQuantity(stock, rentals, request.startDate, request.endDate, ignoreRentalId) >=
    request.quantity
  );
}

function roundJod(value: number): number {
  return Math.round(value * 1000) / 1000;
}
