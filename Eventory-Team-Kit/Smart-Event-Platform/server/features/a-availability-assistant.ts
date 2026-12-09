// Brief 8: AI Availability Assistant. Agent A.
// Understands "I need 60 chairs from the 20th to the 22nd", checks real stock for every day of
// the period, and suggests alternatives or a split across companies when one can't supply it all.
import * as data from '../core/data.ts';
import { bad, date, int, text, type Feature } from '../core/feature.ts';
import { askJson, ask, MODELS } from '../core/llm.ts';
import { availableForRent, companyNames, productCard, rentalDays, rentalQuote, searchProducts, todayIso, type Card } from '../core/tools.ts';

interface Parsed {
  item: string | null;
  quantity: number | null;
  startDate: string | null;
  endDate: string | null;
}

const feature: Feature = {
  brief: [8],
  name: 'availability-assistant',
  async handle(body) {
    const request = text(body.request, 'what you need (item, quantity and dates)', { max: 600 });
    // 1. Understand the request; the form fields, when given, win over what the AI read.
    const parsed = await askJson<Parsed>(
      [
        {
          role: 'system',
          content: `Extract a rental request. Today is ${todayIso()}. Resolve relative dates ("next Friday", "the 20th") to YYYY-MM-DD; a single day means start = end. The item is a short English product keyword (singular, e.g. "chair", "led screen"). Reply with JSON only: {"item": string|null, "quantity": integer|null, "startDate": "YYYY-MM-DD"|null, "endDate": "YYYY-MM-DD"|null}`,
        },
        { role: 'user', content: request },
      ],
      { model: MODELS.fast },
    );
    if (!(body.item || parsed.item)) bad('Tell me which item you need, for example "60 chairs from 2026-12-20 to 2026-12-22".');
    if (!(body.quantity || parsed.quantity)) bad('Tell me how many you need, for example "60 chairs".');
    if (!(body.startDate || parsed.startDate)) bad('Tell me the dates you need them, for example "from 2026-12-20 to 2026-12-22".');
    const item = text(body.item || parsed.item || '', 'the item you need', { max: 80 });
    const quantity = int(body.quantity || parsed.quantity, 'quantity', { min: 1, max: 10_000 })!;
    const startDate = date(body.startDate || parsed.startDate, 'start date', { notPast: true })!;
    const endDate = date(body.endDate || parsed.endDate || parsed.startDate, 'end date')!;
    if (endDate < startDate) bad('The end date must be on or after the start date.');
    const days = rentalDays(startDate, endDate);

    // 2. Check every matching rentable product for every day of the period.
    const found = await searchProducts({ query: item, offer_type: 'rent', limit: 10 });
    const all = await data.customerProducts();
    const names = await companyNames();
    const checks = await Promise.all(
      found.map(async (f) => {
        const p = all.find((x: any) => String(x.id) === f.id);
        const available = await availableForRent(p, startDate, endDate);
        return { p, available, company: names.get(String(p.companyId)) || String(p.companyId) };
      }),
    );
    checks.sort((a, b) => b.available - a.available || Number(a.p.dailyRentalPrice) - Number(b.p.dailyRentalPrice));

    // 3. One supplier if possible, otherwise split greedily (most stock first, then cheapest).
    const single = checks.find((c) => c.available >= quantity);
    let plan: { productId: string; name: string; company: string; quantity: number; quote: unknown }[] = [];
    let left = quantity;
    if (single) {
      plan = [{ productId: String(single.p.id), name: single.p.name, company: single.company, quantity, quote: rentalQuote(single.p, days, quantity) }];
      left = 0;
    } else {
      for (const c of checks) {
        if (left <= 0) break;
        const take = Math.min(left, c.available);
        if (take > 0) {
          plan.push({ productId: String(c.p.id), name: c.p.name, company: c.company, quantity: take, quote: rentalQuote(c.p, days, take) });
          left -= take;
        }
      }
    }
    const status = single ? 'available' : plan.length && left === 0 ? 'split' : plan.length ? 'partial' : 'unavailable';

    const facts = {
      request: { item, quantity, startDate, endDate, days },
      status,
      shortBy: Math.max(0, left),
      plan,
      candidates: checks.map((c) => ({ name: c.p.name, company: c.company, availableForAllDays: c.available, stock: c.p.quantity, dailyPrice: c.p.dailyRentalPrice })),
    };
    const reply = await ask(
      [
        { role: 'system', content: 'You are Eventory\'s availability assistant. In at most 4 short sentences of plain English, tell the customer whether the request can be met, the plan (which company, how many, total JOD), and if not fully possible, what they can do (fewer units, other dates, a similar item). Use only the data given. The price of each plan line is quote.totalPrice (rental + delivery); the deposit (quote.deposit) is refundable, so mention it separately and never add it to the price. No markdown.' },
        { role: 'user', content: JSON.stringify(facts) },
      ],
      { model: MODELS.fast },
    ).catch(() => '');

    const cards: Card[] = plan.map((line) => {
      const p = all.find((x: any) => String(x.id) === line.productId);
      return productCard(p, line.company, { quantity: line.quantity, startDate, endDate, note: `Rent ${line.quantity} from ${line.company}` });
    });
    return { ...facts, reply: reply || summary(status, quantity, item), cards };
  },
};

function summary(status: string, quantity: number, item: string): string {
  if (status === 'available') return `Yes, ${quantity} × ${item} are available for those dates.`;
  if (status === 'split') return `No single company has ${quantity}, but you can split the order as shown.`;
  if (status === 'partial') return `Only part of the ${quantity} × ${item} is free for those dates.`;
  return `No ${item} is free for those dates. Try other dates or a similar item.`;
}

export default feature;
