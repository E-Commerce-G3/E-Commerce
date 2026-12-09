// Brief 12 (AI Package Builder). Owner: Agent B.
// POST /api/ai/package-builder. Body: { companyId, eventType, attendees, days?, budget?, notes? }.
// Suggests a package from the company's own products and services with an initial total price.
// Prices come from the catalog, not from the model. The company edits it and publishes it through
// Lujain's PackagesApi in the browser.
import type { Feature } from '../core/feature.ts';
import { bad, int, money, text } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { askJson, MODELS } from '../core/llm.ts';

interface Pick {
  kind: 'product' | 'service' | 'custom';
  id?: string | null;
  name?: string;
  quantity: number;
  note?: string;
}

const round = (n: number) => Math.round(n * 1000) / 1000;
/** Cuts at a word boundary so a long AI name doesn't end mid-word. */
const clip = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:(·-]+$/, ''));

const feature: Feature = {
  brief: [12],
  name: 'package-builder',
  async handle(body) {
    const companyId = text(body.companyId, 'your company', { max: 80 });
    const eventType = text(body.eventType, 'the event type', { max: 80 });
    const attendees = int(body.attendees, 'the number of attendees', { min: 1, max: 100_000 })!;
    const days = int(body.days, 'the number of days', { min: 1, max: 30, required: false }) ?? 1;
    const budget = money(body.budget, 'the budget', { required: false });
    const notes = text(body.notes, 'notes', { required: false, max: 500 });

    const [products, services] = await Promise.all([data.products(), data.services().catch(() => [])]);
    const own = products.filter((p: any) => String(p.companyId) === companyId);
    const ownServices = services.filter((s: any) => String(s.companyId) === companyId);
    if (!own.length && !ownServices.length) bad('Your company has no products or services yet. Add some in Manage Products or Manage Services first.');

    const catalog = {
      products: own.map((p: any) => ({ id: String(p.id), name: p.name, offerType: p.offerType, salePrice: p.salePrice, dailyRentalPrice: p.dailyRentalPrice, stock: p.quantity })),
      services: ownServices.map((s: any) => ({ id: String(s.id), name: s.name, price: s.price, description: String(s.description ?? '').slice(0, 120) })),
    };
    const r = await askJson<{ name?: string; description?: string; items?: Pick[]; gaps?: string[]; discountPct?: number }>(
      [
        {
          role: 'system',
          content:
            'You help an Eventory supplier (Jordan, JOD) build a ready-made event package from ITS OWN catalog. ' +
            'Pick the products and services that suit the event, with realistic whole-number quantities for the attendee count, never more than the stock. ' +
            'Use only ids from the catalog. List anything important the catalog lacks in "gaps" (do not add it as an item). ' +
            'Suggest a package discount between 0 and 15 percent. ' +
            'Reply with JSON only: {"name": string (max 60 chars), "description": string (2 sentences for customers), ' +
            '"items": [{"kind": "product"|"service", "id": string, "quantity": integer, "note": string (why, max 12 words)}], "gaps": [string], "discountPct": number}. English only.',
        },
        { role: 'user', content: JSON.stringify({ eventType, attendees, days, budgetJod: budget ?? null, notes, catalog }) },
      ],
      { model: MODELS.agent, maxTokens: 4000 },
    );

    const items = (Array.isArray(r.items) ? r.items : []).flatMap((it) => {
      const qty = Math.max(1, Math.round(Number(it?.quantity) || 1));
      if (it?.kind === 'service') {
        const s = ownServices.find((x: any) => String(x.id) === String(it.id));
        if (!s) return [];
        const unitPrice = Number(s.price) || 0;
        return [{ kind: 'service' as const, id: String(s.id), name: String(s.name), quantity: qty, unitPrice, lineTotal: round(unitPrice * qty), note: String(it.note ?? '').slice(0, 100) }];
      }
      const p = own.find((x: any) => String(x.id) === String(it?.id));
      if (!p) return [];
      const quantity = Math.min(qty, Math.max(1, Number(p.quantity) || qty));
      const rents = (p.offerType === 'rent' || p.offerType === 'both') && Number(p.dailyRentalPrice) > 0;
      const unitPrice = rents ? round(Number(p.dailyRentalPrice) * days) : Number(p.salePrice) || 0;
      return [{
        kind: 'product' as const, id: String(p.id), name: String(p.name), quantity, unitPrice, lineTotal: round(unitPrice * quantity),
        note: `${rents ? `Rental, ${days} day(s)` : 'Sale'}${it?.note ? ` · ${String(it.note).slice(0, 80)}` : ''}`,
      }];
    });
    if (!items.length) bad('The AI could not build a package from your catalog. Try a different event type or add more products.');
    const subtotal = round(items.reduce((s, i) => s + i.lineTotal, 0));
    const discountPct = Math.min(15, Math.max(0, Math.round(Number(r.discountPct) || 0)));
    return {
      name: clip(String(r.name || `${eventType} package`).trim(), 60),
      description: String(r.description ?? '').slice(0, 400),
      items,
      gaps: (Array.isArray(r.gaps) ? r.gaps : []).map(String).slice(0, 6),
      subtotal,
      discountPct,
      suggestedPrice: Math.round(subtotal * (1 - discountPct / 100)),
      overBudget: budget !== undefined && subtotal * (1 - discountPct / 100) > budget,
    };
  },
};

export default feature;
