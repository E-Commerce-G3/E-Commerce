// Brief 19 (AI Dynamic Pricing Advisor). Owner: Agent B.
// POST /api/ai/pricing-advisor. Body: { companyId }.
// For each of the company's products: demand from rental requests and orders (last 90 days and
// upcoming), utilisation of stock, how competitors price similar items, the season and the
// current stock. The agent model turns these measured signals into price recommendations; the
// company decides and applies them through Saif's Manage Products.
import type { Feature } from '../core/feature.ts';
import { bad, text } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { rentalDays, todayIso } from '../core/tools.ts';

const DAY = 86_400_000;
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const STOP = new Set(['test', 'the', 'and', 'for', 'with', 'set', 'pack', 'piece', 'pcs', 'new', 'used', 'large', 'small', 'big', 'mini']);
const words = (s: string) => String(s ?? '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !STOP.has(w));

/** Jordan event seasons, used as context only. */
function season(iso: string): string {
  const m = Number(iso.slice(5, 7));
  if (m >= 6 && m <= 9) return 'Summer: peak wedding and outdoor-event season in Jordan.';
  if (m === 12 || m === 1) return 'Winter holidays: year-end corporate parties and New Year; outdoor events drop.';
  if (m >= 3 && m <= 5) return 'Spring: busy season for outdoor events, graduations and conferences.';
  return 'Autumn and late winter: shoulder season with steady conferences and indoor events.';
}

const feature: Feature = {
  brief: [19],
  name: 'pricing-advisor',
  async handle(body) {
    const companyId = text(body.companyId, 'your company', { max: 80 });
    const [products, rentals, orders] = await Promise.all([data.products(), data.rentals(), data.orders().catch(() => [])]);
    const own = products.filter((p: any) => String(p.companyId) === companyId);
    if (!own.length) bad('Your company has no products yet. Add products in Manage Products first.');
    const today = todayIso();
    const from = shift(today, -90);
    const to = shift(today, 90);

    const signals = own.map((p: any) => {
      const id = String(p.id);
      const mine = rentals.filter((r: any) => String(r.productId) === id && r.endDate >= from && r.startDate <= to);
      const confirmed = mine.filter((r: any) => ['approved', 'delivered', 'returned', 'returnedEarly'].includes(r.status));
      const unitDays = confirmed.reduce((s: number, r: any) => s + (Number(r.quantity) || 0) * rentalDays(r.startDate, r.endDate), 0);
      const stock = Math.max(1, Number(p.quantity) || 0);
      const sold = orders
        .filter((o: any) => ['confirmed', 'shipped', 'delivered'].includes(o.status) && String(o.createdAt ?? today).slice(0, 10) >= from)
        .flatMap((o: any) => o.items ?? [])
        .filter((i: any) => String(i.productId) === id)
        .reduce((s: number, i: any) => s + (Number(i.quantity) || 0), 0);
      const similar = products.filter(
        // Same kind of item: a shared name word. Category alone matched a projector to a speaker.
        (q: any) => String(q.companyId) !== companyId && words(q.name).some((w) => words(p.name).includes(w)),
      );
      const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);
      return {
        id,
        name: p.name,
        offerType: p.offerType,
        stock: Number(p.quantity) || 0,
        salePrice: Number(p.salePrice) || 0,
        dailyRentalPrice: Number(p.dailyRentalPrice) || 0,
        weeklyRentalPrice: Number(p.weeklyRentalPrice) || 0,
        rentalRequests180d: mine.length,
        rejectedOrCancelled: mine.filter((r: any) => ['rejected', 'cancelled'].includes(r.status)).length,
        pending: mine.filter((r: any) => r.status === 'pending').length,
        upcomingConfirmed: confirmed.filter((r: any) => r.startDate >= today).length,
        avgRentalDays: confirmed.length ? Math.round((confirmed.reduce((s: number, r: any) => s + rentalDays(r.startDate, r.endDate), 0) / confirmed.length) * 10) / 10 : null,
        utilisationPct: Math.round((unitDays / (stock * 180)) * 1000) / 10,
        unitsSold90d: sold,
        competitors: similar.length,
        competitorAvgDaily: avg(similar.map((q: any) => Number(q.dailyRentalPrice) || 0).filter((x: number) => x > 0)),
        competitorAvgSale: avg(similar.map((q: any) => Number(q.salePrice) || 0).filter((x: number) => x > 0)),
      };
    });

    const ask = () => askJson<{ summary?: string; products?: any[] }>(
      [
        {
          role: 'system',
          content:
            'You are a pricing advisor for an event-equipment rental and sales company on Eventory (Jordan, JOD). ' +
            'For each product, recommend prices from the measured signals: demand (requests, pending, upcoming), utilisation, rejected requests (often stock or price issues), competitor averages, season and stock. ' +
            'Raise prices when demand and utilisation are high or below competitors; lower or add long-rental discounts when demand is low or above competitors. Keep changes within ±30%. ' +
            'Explain each recommendation with 2-3 short reasons that cite the numbers. If the data is thin, say so and keep changes small (confidence "low"). Only price the offer types the product has. ' +
            'Reply with one JSON object only, products first: {"products": [{"id": string, "suggestedDaily": number|null, "suggestedWeekly": number|null, "suggestedSale": number|null, ' +
            '"longRentalDiscountPct": number (0-20, for 7+ days), "confidence": "low"|"medium"|"high", "reasons": [string]}], "summary": string (2 sentences)}. ' +
            'Include every product id you were given. English only.',
        },
        {
          role: 'user',
          // Utilisation as a labelled percent string: a bare 0.3 was read as 30%.
          content: JSON.stringify({
            today,
            season: season(today),
            windowDays: 180,
            products: signals.map(({ utilisationPct, ...x }) => ({ ...x, utilisation: `${utilisationPct}% of stock-days booked` })),
          }),
        },
      ],
      { model: MODELS.agent, maxTokens: 8000, temperature: 0.1 },
    );
    // The model sometimes nests its answer in a string or invents ids; retry once, then fail clearly.
    const ids = new Set(signals.map((x) => x.id));
    const usable = (x: { summary?: unknown; products?: unknown }) =>
      Array.isArray(x.products) && x.products.some((p: any) => ids.has(String(p?.id))) && !String(x.summary ?? '').trim().startsWith('{');
    // Unwraps {"summary": "{\"summary\": ..., \"products\": [...]}"}, the nested shape seen before.
    const unwrap = (x: any) => {
      if (x && !Array.isArray(x.products) && typeof x.summary === 'string' && x.summary.trim().startsWith('{')) {
        try {
          return JSON.parse(x.summary);
        } catch {
          /* keep x */
        }
      }
      return x ?? {};
    };
    let r: { summary?: string; products?: any[] } = {};
    for (let attempt = 1; attempt <= 3 && !usable(r); attempt++) {
      try {
        r = unwrap(await ask());
        if (!usable(r)) console.warn(`[ai] pricing-advisor attempt ${attempt}: unusable shape, keys`, Object.keys(r), JSON.stringify((r as any).products ?? Object.values(r).find(Array.isArray) ?? null).slice(0, 400));
      } catch (error) {
        console.warn(`[ai] pricing-advisor attempt ${attempt}:`, (error as Error).message);
        r = {};
      }
    }
    if (!usable(r)) bad('The AI did not return price advice for your products. Try again in a minute.');

    const byId = new Map((Array.isArray(r.products) ? r.products : []).map((x: any) => [String(x?.id), x]));
    const clamp = (current: number, suggested: unknown) => {
      const n = Number(suggested);
      if (!current || !Number.isFinite(n) || n <= 0) return null;
      return Math.round(Math.min(current * 1.3, Math.max(current * 0.7, n)) * 2) / 2;
    };
    return {
      summary: String(r.summary ?? '').slice(0, 500),
      season: season(today),
      products: signals.map((s) => {
        const x = byId.get(s.id) ?? {};
        return {
          ...s,
          suggestedDaily: s.offerType === 'sale' ? null : clamp(s.dailyRentalPrice, x.suggestedDaily),
          suggestedWeekly: s.offerType === 'sale' ? null : clamp(s.weeklyRentalPrice, x.suggestedWeekly),
          suggestedSale: s.offerType === 'rent' ? null : clamp(s.salePrice, x.suggestedSale),
          longRentalDiscountPct: Math.min(20, Math.max(0, Math.round(Number(x.longRentalDiscountPct) || 0))),
          confidence: ['low', 'medium', 'high'].includes(x.confidence) ? x.confidence : 'low',
          reasons: (Array.isArray(x.reasons) ? x.reasons : []).map(String).slice(0, 4),
        };
      }),
    };
  },
};

export default feature;
