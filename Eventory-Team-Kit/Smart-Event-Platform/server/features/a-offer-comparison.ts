// Brief 4: AI Smart Offer Comparison. Agent A.
// Compares offers from different companies on price, stock, availability, delivery, rating and
// rental terms, and explains which is best for the customer's own criteria.
import * as data from '../core/data.ts';
import { bad, date, int, text, type Feature } from '../core/feature.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { availableForRent, companyNames, productCard, RENTAL_DELIVERY_FEE, rentalDays, rentalQuote, searchProducts } from '../core/tools.ts';

interface Ranking {
  summary: string;
  ranking: { id: string; verdict: string; reasons: string[] }[];
}

const feature: Feature = {
  brief: [4],
  name: 'offer-comparison',
  async handle(body) {
    const criteria = text(body.criteria, 'what matters most to you', { required: false, max: 400 }) || 'best overall value';
    const quantity = int(body.quantity ?? 1, 'quantity', { min: 1, max: 10_000 })!;
    const mode = body.mode === 'buy' ? 'buy' : 'rent';
    const startDate = date(body.startDate, 'start date', { required: false, notPast: true });
    const endDate = date(body.endDate, 'end date', { required: false });
    if (mode === 'rent' && (!startDate || !endDate)) bad('Choose the rental start and end dates to compare rental offers.');
    if (startDate && endDate && endDate < startDate) bad('The end date must be on or after the start date.');

    const ids: string[] = Array.isArray(body.productIds) ? body.productIds.map(String).slice(0, 8) : [];
    let candidates: any[];
    const all = await data.customerProducts();
    if (ids.length >= 2) {
      candidates = all.filter((p: any) => ids.includes(String(p.id)));
    } else {
      const query = text(body.query, 'the item to compare (for example "chair")', { max: 120 });
      const found = await searchProducts({ query, offer_type: mode === 'buy' ? 'sale' : 'rent', limit: 8 });
      candidates = all.filter((p: any) => found.some((f) => f.id === String(p.id)));
    }
    if (candidates.length === 0) bad('No matching offers were found. Try another word, like "chair" or "screen".');

    const [names, reviews] = await Promise.all([companyNames(), data.reviews().catch(() => [])]);
    const days = startDate && endDate ? rentalDays(startDate, endDate) : 0;
    const offers = await Promise.all(
      candidates.map(async (p: any) => {
        const ratings = reviews.filter((r: any) => String(r.productId) === String(p.id)).map((r: any) => Number(r.rating)).filter((n: number) => n > 0);
        const rating = ratings.length ? Math.round((ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length) * 10) / 10 : null;
        const base = {
          id: String(p.id),
          name: p.name,
          company: names.get(String(p.companyId)) || p.companyId,
          condition: p.condition,
          stock: Number(p.quantity) || 0,
          rating,
          reviewCount: ratings.length,
          rentalTerms: String(p.rentalTerms ?? '').slice(0, 160),
          specifications: JSON.stringify(p.specifications ?? {}).slice(0, 200),
        };
        if (mode === 'buy') {
          const unit = Number(p.salePrice) || 0;
          return { ...base, unitPrice: unit, total: unit * quantity, deliveryFeeJod: 3, enoughStock: base.stock >= quantity };
        }
        const available = await availableForRent(p, startDate!, endDate!);
        const quote = rentalQuote(p, days, quantity);
        return { ...base, dailyPrice: p.dailyRentalPrice, weeklyPrice: p.weeklyRentalPrice, availableForDates: available, enoughStock: available >= quantity, quote, deliveryFeeJod: RENTAL_DELIVERY_FEE };
      }),
    );

    const result = await askJson<Ranking>(
      [
        {
          role: 'system',
          content:
            'You compare offers on Eventory, a Jordanian event equipment marketplace. Use only the data given. Prices are JOD. ' +
            'Rank every offer for the customer\'s criteria. Penalise offers without enough stock. Be specific (numbers). ' +
            'For rentals, quote.totalPrice is the price to compare (rental + delivery). The deposit is refundable: mention it separately and never add it to the total. ' +
            'Reply with JSON only: {"summary": string (2-3 sentences, the best choice and why), "ranking": [{"id": string, "verdict": string (max 8 words), "reasons": [string, string, string]}]} with every offer, best first.',
        },
        {
          role: 'user',
          content: `Customer wants to ${mode} ${quantity} unit(s)${days ? ` for ${days} day(s), ${startDate} to ${endDate}` : ''}.\nWhat matters most: ${criteria}\nOffers:\n${JSON.stringify(offers, null, 1)}`,
        },
      ],
      { model: MODELS.agent },
    );

    const byId = new Map(candidates.map((p: any) => [String(p.id), p]));
    const ordered = (result.ranking ?? []).filter((r) => byId.has(String(r.id)));
    for (const o of offers) if (!ordered.some((r) => String(r.id) === o.id)) ordered.push({ id: o.id, verdict: '', reasons: [] });
    return {
      summary: result.summary ?? '',
      offers: ordered.map((r, i) => {
        const offer = offers.find((o) => o.id === String(r.id))!;
        const card = productCard(byId.get(String(r.id)), offer.company, {
          quantity: Math.min(quantity, Math.max(1, (offer as any).availableForDates ?? quantity)),
          startDate,
          endDate,
        });
        return { rank: i + 1, verdict: r.verdict, reasons: (r.reasons ?? []).slice(0, 4), offer, card };
      }),
    };
  },
};

export default feature;
