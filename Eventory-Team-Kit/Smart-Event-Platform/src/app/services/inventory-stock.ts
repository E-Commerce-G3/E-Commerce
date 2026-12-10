import type { RentalDates } from '../models/cart';
import type { Order } from '../models/order';
import type { CatalogProduct } from './product-catalog';

const oneDay = 86_400_000;
const committedStatuses = new Set(['confirmed', 'shipped', 'delivered', 'completed']);
const closedRentals = new Set(['pending', 'rejected', 'cancelled', 'returned', 'returnedEarly']);
export const lowStockThreshold = 5;

export interface InventoryRental extends RentalDates {
  id: string;
  companyId: string;
  productId: string;
  quantity: number;
  status: string;
}

interface Period {
  start: number;
  end: number;
  quantity: number;
}

interface Allocations {
  product: CatalogProduct;
  committed: number;
  pending: number;
  rented: number;
  overdue: number;
  holds: Period[];
  issues: Set<string>;
}

export type StockStatus = 'available' | 'low' | 'out' | 'overallocated' | 'unverified';

export interface InventoryBalance {
  product: CatalogProduct;
  baseline: number | null;
  committed: number;
  pending: number;
  rented: number;
  overdue: number;
  reservedNow: number;
  futureReserved: number;
  available: number | null;
  saleAvailable: number | null;
  overBy: number;
  status: StockStatus;
  issues: string[];
  today: number;
  holds: readonly Period[];
}

export function inventoryDay(now = new Date()): number {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  return stockDay(date);
}

export function stockDay(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
    ? timestamp / oneDay : NaN;
}

export function isQuantity(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function buildInventory(
  products: readonly CatalogProduct[],
  orders: readonly Order[],
  rentals: readonly InventoryRental[],
  today = inventoryDay(),
  exclude: { orderId?: string; rentalId?: string } = {},
): InventoryBalance[] {
  const productsById = new Map<string, Allocations>();
  for (const product of products) {
    if (typeof product?.id !== 'string' || !product.id.trim()) continue;
    const existing = productsById.get(product.id);
    if (existing) {
      existing.issues.add('Duplicate catalog product ID.');
      continue;
    }
    productsById.set(product.id, {
      product, committed: 0, pending: 0, rented: 0, overdue: 0, holds: [], issues: new Set(),
    });
  }

  for (const order of orders) {
    if ((exclude.orderId && order.id === exclude.orderId) || order.status === 'cancelled') continue;
    for (const item of order.items) {
      const entry = productsById.get(item?.productId);
      if (!entry || (item.companyId && item.companyId !== entry.product.companyId)) continue;
      if (!item.companyId || !isQuantity(item.quantity)) {
        entry.issues.add('An order has missing seller information or an invalid quantity.');
      } else if (order.status === 'pending') {
        entry.pending += item.quantity;
      } else if (committedStatuses.has(order.status)) {
        entry.committed += item.quantity;
      } else {
        entry.issues.add('An order has an unknown status.');
      }
    }
  }

  for (const rental of rentals) {
    if (!rental || (exclude.rentalId && rental.id === exclude.rentalId) || closedRentals.has(rental.status)) continue;
    const entry = productsById.get(rental.productId);
    if (!entry || rental.companyId !== entry.product.companyId) continue;
    addRental(entry, rental, today);
  }

  return [...productsById.values()].map(entry => balanceFor(entry, today));
}

function addRental(entry: Allocations, rental: InventoryRental, today: number): void {
  if (!isQuantity(rental.quantity)) {
    entry.issues.add('A rental has an invalid quantity.');
    return;
  }

  const start = stockDay(rental.startDate);
  const end = stockDay(rental.endDate);
  const validDates = end >= start;

  // Rental days are inclusive (rental-rules.ts): a rental holds its quantity from the start day
  // through the end day, so the period's exclusive end is the day after endDate.
  if (rental.status === 'delivered') {
    entry.rented += rental.quantity;
    if (validDates && end < today) entry.overdue += rental.quantity;
    entry.holds.push({ start: today, end: Infinity, quantity: rental.quantity });
    if (!validDates) entry.issues.add('A delivered rental has invalid dates.');
  } else if (rental.status === 'approved') {
    if (!validDates) entry.issues.add('An approved rental has invalid dates.');
    else if (end >= today) entry.holds.push({ start, end: end + 1, quantity: rental.quantity });
  } else {
    entry.issues.add('A rental has an unknown status.');
  }
}

function balanceFor(entry: Allocations, today: number): InventoryBalance {
  const { product, committed, pending, rented, overdue, holds, issues } = entry;
  const baseline = Number.isSafeInteger(product.quantity) && product.quantity >= 0 ? product.quantity : null;
  if (baseline === null) issues.add('Catalog stock must be a non-negative whole number.');
  if (typeof product.companyId !== 'string' || !product.companyId.trim()) issues.add('Company ID is missing from the catalog.');
  if (typeof product.name !== 'string' || !product.name.trim()) issues.add('Catalog product name is missing.');
  if (!['sale', 'rent', 'both'].includes(product.offerType)) issues.add('Catalog offer type is unknown.');

  const occupiedNow = peak(holds, today, today + 1);
  const reservedNow = occupiedNow - rented;
  const futureReserved = peak(holds.filter(hold => hold.start > today), today);
  const maximumUsed = committed + peak(holds, today);
  if (![pending, maximumUsed, reservedNow].every(Number.isSafeInteger)) {
    issues.add('Recorded quantities exceed the supported range.');
  }

  const overBy = baseline === null ? 0 : Math.max(0, maximumUsed - baseline);
  const verified = baseline !== null && issues.size === 0;
  const available = verified ? Math.max(0, baseline - committed - occupiedNow) : null;
  const saleAvailable = verified ? Math.max(0, baseline - maximumUsed) : null;
  const status: StockStatus = available === null ? 'unverified'
    : overBy ? 'overallocated' : available === 0 ? 'out' : available <= lowStockThreshold ? 'low' : 'available';

  return { product, baseline, committed, pending, rented, overdue, reservedNow, futureReserved, available, saleAvailable,
    overBy, status, issues: [...issues], holds, today };
}

export function rentalAvailability(balance: InventoryBalance, dates: RentalDates | null): number | null {
  if (balance.available === null || balance.baseline === null || !dates) return null;
  const start = stockDay(dates.startDate);
  const end = stockDay(dates.endDate);
  if (!(start >= balance.today && end >= start)) return null;
  return Math.max(0, balance.baseline - balance.committed - peak(balance.holds, start, end + 1));
}

/**
 * Units free for a one-day rental on each of `days` days from `fromDate` (availability tracker,
 * 2026-12-10). Same rule as `rentalAvailability`; a day is null when it is before today or the
 * stock can't be verified.
 */
export function dailyRentalAvailability(
  balance: InventoryBalance,
  fromDate: string,
  days: number,
): { date: string; free: number | null }[] {
  const start = stockDay(fromDate);
  if (!Number.isFinite(start)) return [];
  return Array.from({ length: Math.max(0, Math.floor(days)) }, (_, i) => {
    const date = new Date((start + i) * oneDay).toISOString().slice(0, 10);
    return { date, free: rentalAvailability(balance, { startDate: date, endDate: date }) };
  });
}

// Sweep concurrent reservations; end dates are exclusive and share a boundary with later starts.
function peak(periods: readonly Period[], start: number, end = Infinity): number {
  const boundaries = new Map<number, number>();
  for (const period of periods) {
    const from = Math.max(start, period.start);
    const until = Math.min(end, period.end);
    if (until <= from) continue;
    boundaries.set(from, (boundaries.get(from) ?? 0) + period.quantity);
    if (Number.isFinite(until)) boundaries.set(until, (boundaries.get(until) ?? 0) - period.quantity);
  }

  let current = 0;
  let maximum = 0;
  for (const date of [...boundaries.keys()].sort((left, right) => left - right)) {
    current += boundaries.get(date) ?? 0;
    maximum = Math.max(maximum, current);
  }
  return maximum;
}
