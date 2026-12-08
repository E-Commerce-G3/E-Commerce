import type { Cart, CartItem, RentalDates } from '../../models/cart';

export interface CartProduct {
  id: string;
  companyId?: string;
  name: string;
  images?: string[];
  offerType: string;
  salePrice: number;
  dailyRentalPrice: number;
  quantity: number;
}

export interface CartLine {
  key: string;
  cart: Cart;
  item: CartItem;
  product: CartProduct | null;
  stock: number;
  unitPrice: number | null;
  days: number | null;
  totalFils: number | null;
  issue: string | null;
}

export function rentalDays(dates: RentalDates | null): number | null {
  if (!dates) return null;
  const start = parseDate(dates.startDate);
  const end = parseDate(dates.endDate);
  return end > start ? (end - start) / 86_400_000 : null;
}

function parseDate(value: string): number {
  const time = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time)
    && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}

export function buildLine(
  cart: Cart, item: CartItem, carts: Cart[], product: CartProduct | null | undefined,
): CartLine {
  const days = cart.type === 'rent' ? rentalDays(cart.rentalDates) : 1;
  const offered = product?.offerType === cart.type || product?.offerType === 'both';
  const rate = cart.type === 'rent' ? product?.dailyRentalPrice : product?.salePrice;
  const unitPrice = offered && typeof rate === 'number' && Number.isFinite(rate) && rate >= 0 ? rate : null;
  const reservedInCart = cart.type === 'sale' ? carts
    .filter(other => other.type === 'sale' && other.id !== cart.id)
    .flatMap(other => other.items)
    .filter(other => other.productId === item.productId)
    .reduce((quantity, other) => quantity + other.quantity, 0) : 0;
  const catalogStock = product && Number.isSafeInteger(product.quantity) ? product.quantity : 0;
  const stock = Math.max(0, catalogStock - reservedInCart);

  let issue: string | null = null;
  if (!product) issue = 'This product is no longer listed.';
  else if (unitPrice === null) issue = 'This product is unavailable for this option.';
  else if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) issue = 'This item has an invalid quantity.';
  else if (!stock) issue = 'Out of stock.';
  else if (item.quantity > stock) issue = `Only ${stock} available. Update the quantity or remove this item.`;
  else if (days === null) issue = 'This rental date range is invalid. Remove it and choose new dates.';

  const totalFils = unitPrice === null || days === null ? null : Math.round(unitPrice * 1000) * item.quantity * days;
  if (!issue && !Number.isSafeInteger(totalFils)) issue = 'This item total is unavailable.';

  return {
    key: `${cart.id}-${item.productId}`, cart, item, product: product ?? null, stock, unitPrice, days, issue,
    totalFils: issue ? null : totalFils,
  };
}

export function totalJod(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + (line.totalFils ?? 0), 0) / 1000;
}
