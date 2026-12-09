// Brief 29: Supplier Performance & Quality Score. Agent A (taken over from B on 2026-12-09).
// Scores every supplier from its real records with fixed rules, and says how much data the score rests on.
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
  bookings: number;
  bookingsConfirmed: number;
  bookingsCancelled: number;
  reviews: number;
  averageRating: number | null;
  products: number;
  productsInStock: number;
  productsComplete: number;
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
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

async function allSuppliers() {
  const [companies, products, rentals, services, venues, catering, bookings, reviews] = await Promise.all([
    data.companies().catch(() => []),
    data.customerProducts().catch(() => []),
    data.rentals().catch(() => []),
    data.services().catch(() => []),
    data.venues().catch(() => []),
    data.catering().catch(() => []),
    data.bookings().catch(() => []),
    data.reviews().catch(() => []),
  ]);
  const names = new Map(companies.map((c: any) => [String(c.id), String(c.name ?? '')]));
  const ids = new Set<string>();
  const add = (v: unknown) => v !== undefined && v !== null && v !== '' && ids.add(String(v));
  [...products, ...rentals, ...services, ...venues, ...catering].forEach((r: any) => add(r.companyId));
  bookings.forEach((b: any) => add(b.providerId ?? b.companyId));
  companies.forEach((c: any) => add(c.id));
  const productCompany = new Map(products.map((p: any) => [String(p.id), String(p.companyId)]));

  return [...ids].map((id) => {
    const mine = (list: any[], key = 'companyId') => list.filter((r) => String(r[key]) === id);
    const r = mine(rentals);
    const b = bookings.filter((x: any) => String(x.providerId ?? x.companyId) === id);
    const p = mine(products);
    const rv = reviews.filter((x: any) => productCompany.get(String(x.productId)) === id || String(x.companyId) === id);
    const ratings = rv.map((x: any) => Number(x.rating)).filter((n: number) => n >= 1 && n <= 5);
    const metrics: Metrics = {
      rentals: r.length,
      rentalsFulfilled: r.filter((x: any) => FULFILLED.includes(x.status)).length,
      rentalsRejected: r.filter((x: any) => REJECTED.includes(x.status)).length,
      rentalsPending: r.filter((x: any) => x.status === 'pending').length,
      bookings: b.length,
      bookingsConfirmed: b.filter((x: any) => CONFIRMED.includes(x.status)).length,
      bookingsCancelled: b.filter((x: any) => REJECTED.includes(x.status)).length,
      reviews: ratings.length,
      averageRating: ratings.length ? Math.round((ratings.reduce((s: number, n: number) => s + n, 0) / ratings.length) * 10) / 10 : null,
      products: p.length,
      productsInStock: p.filter((x: any) => Number(x.quantity) > 0).length,
      productsComplete: p.filter((x: any) => String(x.description ?? '').length >= 20 && Array.isArray(x.images) && x.images.length > 0).length,
      listings: p.length + mine(services).length + mine(venues).length + mine(catering).length,
    };
    return { id, name: names.get(id) || id, inCompanies: names.has(id), ...score(metrics) , metrics };
  });
}

/** Weighted score over the signals that exist; missing signals are left out, not counted as zero. */
function score(m: Metrics): { score: number | null; confidence: 'none' | 'low' | 'medium' | 'high'; parts: Part[] } {
  const parts: Part[] = [];
  const decided = m.rentalsFulfilled + m.rentalsRejected;
  if (decided > 0) parts.push({ label: 'Rental reliability', score: pct(m.rentalsFulfilled, decided), weight: 35, basis: `${m.rentalsFulfilled} of ${decided} decided rentals fulfilled` });
  const bookingsDecided = m.bookingsConfirmed + m.bookingsCancelled;
  if (bookingsDecided > 0) parts.push({ label: 'Booking reliability', score: pct(m.bookingsConfirmed, bookingsDecided), weight: 20, basis: `${m.bookingsConfirmed} of ${bookingsDecided} decided bookings confirmed` });
  if (m.averageRating !== null) parts.push({ label: 'Customer rating', score: Math.round(((m.averageRating - 1) / 4) * 100), weight: 30, basis: `${m.averageRating}/5 from ${m.reviews} review(s)` });
  if (m.products > 0) {
    parts.push({ label: 'Stock', score: pct(m.productsInStock, m.products), weight: 7, basis: `${m.productsInStock} of ${m.products} products in stock` });
    parts.push({ label: 'Listing quality', score: pct(m.productsComplete, m.products), weight: 8, basis: `${m.productsComplete} of ${m.products} products with a description and photo` });
  }
  const weight = parts.reduce((s, p) => s + p.weight, 0);
  const records = decided + bookingsDecided + m.reviews;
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
