import type { Cart, CartItem } from '../../models/cart';

import type { CatalogProduct } from '../../services/product-catalog';

// This file is also loaded by the Stripe server (server/stripe/commerce.mts) through Node's type
// stripping, so it keeps type-only imports. The availability window below follows
// services/product-availability.ts (integration 2026-12-09).
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date on this device or server, as `YYYY-MM-DD`. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** A `YYYY-MM-DD` day for people, e.g. "Dec 20, 2026" (same format as services/product-availability.ts). */
function formatDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** The last rented day: cart rental ranges end on the (exclusive) return date. */
function dayBefore(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** Why the product can't be bought or rented for this cart's dates, or null. */
function windowIssue(cart: Cart, product: CatalogProduct): string | null {
  const availability = (product.availability && typeof product.availability === 'object'
    ? product.availability : {}) as Record<string, unknown>;
  if (availability['available'] === false || availability['isAvailable'] === false) {
    return 'This product is unavailable right now.';
  }
  const date = (value: unknown) => (typeof value === 'string' && ISO_DATE.test(value) ? value : null);
  const from = date(availability['availableFrom']);
  const until = date(availability['availableUntil']);
  const first = cart.type === 'sale' ? today() : cart.rentalDates?.startDate;
  const last = cart.type === 'sale' ? first : cart.rentalDates && dayBefore(cart.rentalDates.endDate);
  if (!first || !last) return null;
  if (cart.type === 'sale' && from && first < from) return `Available from ${formatDay(from)}.`;
  if (cart.type === 'sale' && until && first > until) return `No longer available (until ${formatDay(until)}).`;
  if ((from && first < from) || (until && last > until)) {
    return `These dates are outside the product's availability (${[from, until].filter((d): d is string => !!d).map(formatDay).join(' – ')}).`;
  }
  return null;
}

export interface CartLine {
  key: string;
  cart: Cart;
  item: CartItem;
  product: CatalogProduct | null;
  stock: number;
  unitPrice: number | null;
  days: number | null;
  totalFils: number | null;
  issue: string | null;
}

export function buildLine(
  cart: Cart, item: CartItem, carts: Cart[], product: CatalogProduct | null | undefined, available: number | null,
  rental?: { days: number | null; totalFils: number | null },
): CartLine {
  const days = cart.type === 'rent' ? rental?.days ?? null : 1;
  const offered = product?.offerType === cart.type || product?.offerType === 'both';
  const rate = cart.type === 'rent' ? product?.dailyRentalPrice : product?.salePrice;
  const unitPrice = offered && typeof rate === 'number' && Number.isFinite(rate)
    && (cart.type === 'rent' ? rate > 0 : rate >= 0) ? rate : null;
  const reservedInCart = cart.type === 'sale' ? carts
    .filter(other => other.type === 'sale' && other.id !== cart.id)
    .flatMap(other => other.items)
    .filter(other => other.productId === item.productId)
    .reduce((quantity, other) => quantity + other.quantity, 0) : 0;
  const stock = Math.max(0, (available ?? 0) - reservedInCart);

  let issue: string | null = null;
  const outsideWindow = product ? windowIssue(cart, product) : null;
  if (!product) issue = 'This product is no longer listed.';
  else if (outsideWindow) issue = outsideWindow;
  else if (unitPrice === null) issue = 'This product is unavailable for this option.';
  else if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) issue = 'This item has an invalid quantity.';
  else if (days === null) issue = 'This rental date range is invalid. Remove it and choose new dates.';
  else if (available === null) issue = 'Stock is unverified or the rental dates are no longer available.';
  else if (!stock) issue = 'Out of stock.';
  else if (item.quantity > stock) issue = `Only ${stock} available. Update the quantity or remove this item.`;

  const totalFils = cart.type === 'rent'
    ? rental?.totalFils ?? null
    : unitPrice === null ? null : Math.round(unitPrice * 1000) * item.quantity;
  if (!issue && !Number.isSafeInteger(totalFils)) issue = 'This item total is unavailable.';

  return {
    key: `${cart.id}-${item.productId}`, cart, item, product: product ?? null, stock, unitPrice, days, issue,
    totalFils: issue ? null : totalFils,
  };
}

export function totalJod(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + (line.totalFils ?? 0), 0) / 1000;
}
