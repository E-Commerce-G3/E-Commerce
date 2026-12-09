import type { Cart, CartItem } from '../../models/cart';

import type { CatalogProduct } from '../../services/product-catalog';
import { availabilityProblem, availabilityWindow, isSwitchedOn, windowAllows } from '../../services/product-availability';
import { todayIso } from '../../services/rental-rules';

/** The last rented day: cart rental ranges end on the (exclusive) return date. */
function dayBefore(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** Why the product can't be bought or rented for this cart's dates, or null (integration 2026-12-09). */
function windowIssue(cart: Cart, product: CatalogProduct): string | null {
  if (!isSwitchedOn(product)) return 'This product is unavailable right now.';
  const window = availabilityWindow(product);
  if (cart.type === 'sale') return availabilityProblem(window, todayIso()) || null;
  const dates = cart.rentalDates;
  if (!dates) return null;
  return windowAllows(window, dates.startDate, dayBefore(dates.endDate))
    ? null
    : `These dates are outside the product's availability (${[window.from, window.until].filter(Boolean).join(' – ')}).`;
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
