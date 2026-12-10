// Brief 29: Supplier Performance & Quality Score. Agent A (taken over from B on 2026-12-09).
// Scores every supplier from its real records with fixed rules (rental, order and booking reliability, customer
// rating, delivery on time, pricing transparency, stock and listing quality), and says how much data it rests on.
// Opening one supplier adds AI-written strengths and improvements built only from those numbers.
import type { Feature } from '../core/feature.ts';
import { bad } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { JSON_ONLY } from './a-planner-common.ts';

interface Metrics {
  rentals: number;
  rentalsFulfilled: number;
  rentalsRejected: number;
  rentalsPending: number;
  orders: number;
  ordersFulfilled: number;
  ordersCancelled: number;
  bookings: number;
  bookingsConfirmed: number;
  bookingsCancelled: number;
  reviews: number;
  averageRating: number | null;
  deliveries: number;
  deliveriesOnTime: number;
  deliveryReassignments: number;
  products: number;
  productsInStock: number;
  productsComplete: number;
  productsPriceClear: number;
  listings: number;
}

interface Part {
  label: string;
  score: number;
  weight: number;
  basis: string;
}

const FULFILLED = ['approved', 'delivered', 'returned', 'returnedEarly', 'returnedLate', 'completed'];
const REJECTED = ['rejected', 'cancelled', 'canceled'];
const CONFIRMED = ['confirmed', 'approved', 'completed'];
const ORDER_FULFILLED = ['confirmed', 'shipped', 'delivered', 'completed'];
/** A purchase counts as delivered on time within this many days of the order (no promised date is stored). */
const ORDER_DELIVERY_DAYS = 3;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const filled = (v: unknown) => typeof v === 'string' && v.trim().length >= 3;
const positive = (v: unknown) => Number(v) > 0;
const ammanDay = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

/**
 * Pricing transparency: the customer sees every price the offer needs, the delivery fee can be worked out
 * (an assigned delivery partner), and the delivery, return and extra-fee terms are written down; rentals also
 * state their rental terms.
 */
function priceClear(p: any): boolean {
  const offer = String(p.offerType ?? '');
  const sells = offer === 'sale' || offer === 'both';
  const rents = offer === 'rent' || offer === 'both';
  if (!sells && !rents) return false;
  if (sells && !positive(p.salePrice)) return false;
  if (rents && (!positive(p.dailyRentalPrice) || !filled(p.rentalTerms))) return false;
  return !!p.deliveryProviderId && filled(p.deliveryTerms) && filled(p.returnTerms) && filled(p.additionalFees);
}

/** Delivered on time: rentals by their start date, purchases within ORDER_DELIVERY_DAYS of the order. */
function onTime(record: any, kind: 'rental' | 'order'): boolean | null {
  const delivered = record?.delivery?.deliveredAt;
  if (typeof delivered !== 'string' || Number.isNaN(Date.parse(delivered))) return null;
  if (kind === 'rental') return /^\d{4}-\d{2}-\d{2}$/.test(String(record.startDate)) ? ammanDay(delivered) <= record.startDate : null;
  const created = Date.parse(String(record.createdAt ?? ''));
  if (Number.isNaN(created)) return null;
  return Date.parse(delivered) - created <= ORDER_DELIVERY_DAYS * 24 * 60 * 60 * 1000;
}

async function allSuppliers() {
  const [companies, products, rentals, orders, services, venues, catering, packages, bookings, reviews] = await Promise.all([
    data.companies().catch(() => []),
    data.customerProducts().catch(() => []),
    data.rentals().catch(() => []),
    data.orders().catch(() => []),
    data.services().catch(() => []),
    data.venues().catch(() => []),
    data.catering().catch(() => []),
    data.packages().catch(() => []),
    data.bookings().catch(() => []),
    data.reviews().catch(() => []),
  ]);
  const names = new Map(companies.map((c: any) => [String(c.id), String(c.name ?? '')]));
  const ids = new Set<string>();
  const add = (v: unknown) => v !== undefined && v !== null && v !== '' && ids.add(String(v));
  [...products, ...rentals, ...services, ...venues, ...catering].forEach((r: any) => add(r.companyId));
  bookings.forEach((b: any) => add(b.providerId ?? b.companyId));
  companies.forEach((c: any) => add(c.id));
  // Reviews point at a listing (targetType + targetId); find the company that owns it.
  const owner = new Map<string, string>();
  const own = (type: string, list: any[]) => list.forEach((x: any) => owner.set(`${type}:${x.id}`, String(x.companyId ?? x.providerId ?? '')));
  own('product', products);
  own('service', services);
  own('venue', venues);
  own('catering', catering);
  own('package', packages);
  const orderCompany = (o: any) => String(o.items?.[0]?.companyId ?? o.companyId ?? '');

  return [...ids].map((id) => {
    const mine = (list: any[], key = 'companyId') => list.filter((r) => String(r[key]) === id);
    const r = mine(rentals);
    const o = orders.filter((x: any) => orderCompany(x) === id);
    const b = bookings.filter((x: any) => String(x.providerId ?? x.companyId) === id);
    const p = mine(products);
    const rv = reviews.filter((x: any) => owner.get(`${x.targetType}:${x.targetId}`) === id);
    const ratings = rv.map((x: any) => Number(x.rating)).filter((n: number) => n >= 1 && n <= 5);
    const timing = [...r.map((x: any) => onTime(x, 'rental')), ...o.map((x: any) => onTime(x, 'order'))].filter((v): v is boolean => v !== null);
    const metrics: Metrics = {
      rentals: r.length,
      rentalsFulfilled: r.filter((x: any) => FULFILLED.includes(x.status)).length,
      rentalsRejected: r.filter((x: any) => REJECTED.includes(x.status)).length,
      rentalsPending: r.filter((x: any) => x.status === 'pending').length,
      orders: o.length,
      ordersFulfilled: o.filter((x: any) => ORDER_FULFILLED.includes(x.status)).length,
      ordersCancelled: o.filter((x: any) => REJECTED.includes(x.status)).length,
      bookings: b.length,
      bookingsConfirmed: b.filter((x: any) => CONFIRMED.includes(x.status)).length,
      bookingsCancelled: b.filter((x: any) => REJECTED.includes(x.status)).length,
      reviews: ratings.length,
      averageRating: ratings.length ? Math.round((ratings.reduce((s: number, n: number) => s + n, 0) / ratings.length) * 10) / 10 : null,
      deliveries: timing.length,
      deliveriesOnTime: timing.filter(Boolean).length,
      deliveryReassignments: [...r, ...o].filter((x: any) => Array.isArray(x.delivery?.rejected) && x.delivery.rejected.length > 0).length,
      products: p.length,
      productsInStock: p.filter((x: any) => Number(x.quantity) > 0).length,
      productsComplete: p.filter((x: any) => String(x.description ?? '').length >= 20 && Array.isArray(x.images) && x.images.length > 0).length,
      productsPriceClear: p.filter(priceClear).length,
      listings: p.length + mine(services).length + mine(venues).length + mine(catering).length,
    };
    return { id, name: names.get(id) || id, inCompanies: names.has(id), ...score(metrics) , metrics };
  });
}

/** Weighted score over the signals that exist; missing signals are left out, not counted as zero. */
function score(m: Metrics): { score: number | null; confidence: 'none' | 'low' | 'medium' | 'high'; parts: Part[] } {
  const parts: Part[] = [];
  const decided = m.rentalsFulfilled + m.rentalsRejected;
  if (decided > 0) parts.push({ label: 'Rental reliability', score: pct(m.rentalsFulfilled, decided), weight: 22, basis: `${m.rentalsFulfilled} of ${decided} decided rentals fulfilled` });
  const ordersDecided = m.ordersFulfilled + m.ordersCancelled;
  if (ordersDecided > 0) parts.push({ label: 'Order reliability', score: pct(m.ordersFulfilled, ordersDecided), weight: 13, basis: `${m.ordersFulfilled} of ${ordersDecided} decided purchase orders confirmed` });
  const bookingsDecided = m.bookingsConfirmed + m.bookingsCancelled;
  if (bookingsDecided > 0) parts.push({ label: 'Booking reliability', score: pct(m.bookingsConfirmed, bookingsDecided), weight: 15, basis: `${m.bookingsConfirmed} of ${bookingsDecided} decided bookings confirmed` });
  if (m.averageRating !== null) parts.push({ label: 'Customer rating', score: Math.round(((m.averageRating - 1) / 4) * 100), weight: 22, basis: `${m.averageRating}/5 from ${m.reviews} review(s)` });
  if (m.deliveries > 0) {
    const reassigned = m.deliveryReassignments ? `; ${m.deliveryReassignments} had to be reassigned to another delivery partner` : '';
    parts.push({ label: 'Delivery on time', score: pct(m.deliveriesOnTime, m.deliveries), weight: 13, basis: `${m.deliveriesOnTime} of ${m.deliveries} deliveries on time (rentals by their start date, purchases within ${ORDER_DELIVERY_DAYS} days)${reassigned}` });
  }
  if (m.products > 0) {
    parts.push({ label: 'Pricing transparency', score: pct(m.productsPriceClear, m.products), weight: 8, basis: `${m.productsPriceClear} of ${m.products} products show every price, a delivery partner, and delivery, return and extra-fee terms` });
    parts.push({ label: 'Stock', score: pct(m.productsInStock, m.products), weight: 3, basis: `${m.productsInStock} of ${m.products} products in stock` });
    parts.push({ label: 'Listing quality', score: pct(m.productsComplete, m.products), weight: 4, basis: `${m.productsComplete} of ${m.products} products with a description and photo` });
  }
  const weight = parts.reduce((s, p) => s + p.weight, 0);
  const records = decided + ordersDecided + bookingsDecided + m.reviews;
  return {
    score: weight ? Math.round(parts.reduce((s, p) => s + p.score * p.weight, 0) / weight) : null,
    confidence: records === 0 ? (parts.length ? 'low' : 'none') : records < 5 ? 'low' : records < 20 ? 'medium' : 'high',
    parts,
  };
}

const feature: Feature = {
  brief: [29],
  name: 'supplier-score',
  async handle(body) {
    const suppliers = (await allSuppliers()).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.metrics.listings - a.metrics.listings);
    const list = suppliers.map(({ id, name, inCompanies, score, confidence, metrics }) => ({ id, name, inCompanies, score, confidence, listings: metrics.listings, rentals: metrics.rentals, reviews: metrics.reviews }));
    const wanted = typeof body?.companyId === 'string' ? body.companyId.trim() : '';
    if (!wanted) return { suppliers: list, selected: null };
    if (wanted.length > 128) bad('That supplier id is too long.');
    const s = suppliers.find((x) => x.id === wanted);
    if (!s) bad('That supplier was not found.');

    let advice: { summary?: string; strengths?: string[]; improvements?: string[] } = {};
    if (s.parts.length) {
      try {
        advice = await askJson(
          [
            {
              role: 'system',
              content:
                'You review an event-equipment supplier on Eventory (Jordan) from its performance numbers. Use only the numbers given; say plainly when there is too little data. ' +
                `${JSON_ONLY} Shape: {"summary": string (2 sentences), "strengths": [string] (1-3), "improvements": [string] (2-4 concrete actions for the supplier)}`,
            },
            { role: 'user', content: JSON.stringify({ supplier: s.name, score: s.score, confidence: s.confidence, parts: s.parts, metrics: s.metrics }) },
          ],
          { model: MODELS.agent, maxTokens: 2500 },
        );
      } catch {
        /* the numbers stand on their own */
      }
    }
    const strings = (v: unknown, n: number) => (Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, n) : []);
    return {
      suppliers: list,
      selected: {
        id: s.id,
        name: s.name,
        inCompanies: s.inCompanies,
        score: s.score,
        confidence: s.confidence,
        parts: s.parts,
        metrics: s.metrics,
        summary: typeof advice.summary === 'string' ? advice.summary : s.parts.length ? '' : 'There is no performance data for this supplier yet.',
        strengths: strings(advice.strengths, 3),
        improvements: strings(advice.improvements, 4),
      },
    };
  },
};

export default feature;
