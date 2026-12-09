export interface OwnedCompanyLike {
  userId: string;
}

export interface CustomerReviewLike {
  customerId: string;
}

export interface OwnedRecordLike {
  id: string;
  userId: string;
}

export interface OwnedReviewRecord extends CustomerReviewLike {
  id: string;
  review: string;
}

export interface ReviewMutationPort<T extends OwnedReviewRecord> {
  update(id: string, patch: { review: string }): Promise<T>;
  delete(id: string): Promise<unknown>;
}

export interface CompanyOrderLine {
  companyId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface CompanyOrderLike {
  id: string;
  status: string;
  createdAt: string;
  totalPrice: number;
  items: readonly CompanyOrderLine[];
}

export interface CompanyRentalLike {
  id: string;
  companyId: string;
  status: string;
  startDate: string;
  totalPrice: number;
}

export interface CompanyBookingLike {
  id: string;
  providerId: string;
  status: string;
  date: string;
  price: number;
}

export interface P6FinancialRow {
  id: string;
  kind: 'order' | 'rental' | 'booking';
  date: string;
  status: string;
  amount: number;
}

export interface P6FinancialRows {
  rows: P6FinancialRow[];
  totals: { sales: number; rentals: number; bookings: number };
  /** A cross-resource total stays unavailable until the team defines aggregation rules. */
  combinedTotal: null;
}

export function pageErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

export function companiesForFirebaseUid<T extends OwnedCompanyLike>(uid: string, records: readonly T[]): T[] {
  if (!uid.trim()) return [];
  return records.filter((record) => record?.userId === uid);
}

export function reviewsForCustomerUid<T extends CustomerReviewLike>(uid: string, records: readonly T[]): T[] {
  if (!uid.trim()) return [];
  return records.filter((record) => record?.customerId === uid);
}

export function ownsReview(uid: string, review: CustomerReviewLike | undefined): boolean {
  return Boolean(uid.trim()) && review?.customerId === uid;
}

/** Verify both the loaded owner and the API response around a P6-owned company update. */
export async function updateOwnedCompany<T extends OwnedRecordLike, P extends object>(
  uid: string,
  company: T,
  patch: P,
  update: (id: string, patch: P) => Promise<T>,
): Promise<T> {
  if (!uid.trim() || company.userId !== uid) throw new Error('Company ownership could not be verified.');
  const saved = await update(company.id, patch);
  if (saved.userId !== uid) throw new Error('Company ownership could not be verified in the API response.');
  return saved;
}

/** Only permits a review text mutation after exact Firebase customer ownership checks. */
export async function updateOwnedReview<T extends OwnedReviewRecord>(
  uid: string,
  review: T,
  content: string,
  api: ReviewMutationPort<T>,
): Promise<T> {
  if (!ownsReview(uid, review)) throw new Error('Review ownership could not be verified.');
  const saved = await api.update(review.id, { review: content });
  if (!ownsReview(uid, saved)) throw new Error('Review ownership could not be verified in the API response.');
  return saved;
}

export async function deleteOwnedReview<T extends OwnedReviewRecord>(
  uid: string,
  review: T,
  api: ReviewMutationPort<T>,
): Promise<void> {
  if (!ownsReview(uid, review)) throw new Error('Review ownership could not be verified.');
  await api.delete(review.id);
}

/** Sum only company-owned order lines; order.totalPrice may contain other sellers' lines or fees. */
export function companyLineAmount(items: readonly CompanyOrderLine[], companyId: string): number {
  if (!companyId.trim()) return 0;
  return roundJod(items.reduce((sum, item) => {
    if (item?.companyId !== companyId || !item.productId?.trim()) return sum;
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) return sum;
    if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) return sum;
    return sum + item.quantity * item.unitPrice;
  }, 0));
}

export function buildFinancialRows(
  companyId: string,
  startDate: string,
  endDate: string,
  sources: {
    orders: readonly CompanyOrderLike[];
    rentals: readonly CompanyRentalLike[];
    bookings: readonly CompanyBookingLike[];
  },
): P6FinancialRows {
  if (!companyId.trim()) {
    return { rows: [], totals: { sales: 0, rentals: 0, bookings: 0 }, combinedTotal: null };
  }

  const hasPeriod = Boolean(startDate || endDate);
  const validPeriod = !hasPeriod || isDateRange(startDate, endDate);
  if (!validPeriod) return { rows: [], totals: { sales: 0, rentals: 0, bookings: 0 }, combinedTotal: null };

  const inPeriod = (value: string): string | null => {
    const date = calendarDate(value);
    if (!date) return null;
    if (hasPeriod && (date < startDate || date > endDate)) return null;
    return date;
  };

  const rows: P6FinancialRow[] = [];
  for (const order of sources.orders) {
    const date = inPeriod(order.createdAt);
    if (!date || isExcludedStatus(order.status)) continue;
    const amount = companyLineAmount(order.items, companyId);
    if (!amount || !order.id) continue;
    rows.push({ id: order.id, kind: 'order', date, status: order.status, amount });
  }
  for (const rental of sources.rentals) {
    const date = inPeriod(rental.startDate);
    if (!date || rental.companyId !== companyId || isExcludedStatus(rental.status)) continue;
    if (!Number.isFinite(rental.totalPrice) || rental.totalPrice < 0 || !rental.id) continue;
    rows.push({ id: rental.id, kind: 'rental', date, status: rental.status, amount: rental.totalPrice });
  }
  for (const booking of sources.bookings) {
    const date = inPeriod(booking.date);
    if (!date || booking.providerId !== companyId || isExcludedStatus(booking.status)) continue;
    if (!Number.isFinite(booking.price) || booking.price < 0 || !booking.id) continue;
    rows.push({ id: booking.id, kind: 'booking', date, status: booking.status, amount: booking.price });
  }

  const totalFor = (kind: P6FinancialRow['kind']) =>
    roundJod(rows.filter((row) => row.kind === kind).reduce((sum, row) => sum + row.amount, 0));

  return {
    rows: rows.sort((left, right) => left.date.localeCompare(right.date)),
    totals: { sales: totalFor('order'), rentals: totalFor('rental'), bookings: totalFor('booking') },
    combinedTotal: null,
  };
}

export function isExcludedStatus(status: string): boolean {
  return status === 'cancelled' || status === 'rejected';
}

export function calendarDate(value: string): string | null {
  if (typeof value !== 'string') return null;
  const date = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

function isDateRange(start: string, end: string): boolean {
  const from = calendarDate(start);
  const to = calendarDate(end);
  return Boolean(from && to && from <= to);
}

function roundJod(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}
