// Brief 22 (RFQ & Vendor Bidding). Owner: Agent B.
// POST /api/ai/rfq-draft: turns a plain-English event description into an RFQ item list.
// POST /api/ai/rfq-suggest-bid: drafts a supplier's bid from its own catalog prices.
// The RFQ and bid records themselves are saved by the browser (AdvancedStore); this server stays read-only.
import type { Feature } from '../core/feature.ts';
import { bad, int, money, text } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { askJson, MODELS } from '../core/llm.ts';

interface DraftItem {
  label: string;
  quantity: number;
  notes: string;
}

const draft: Feature = {
  brief: [22],
  name: 'rfq-draft',
  async handle(body) {
    const description = text(body.description, 'a description of your event', { max: 1500 });
    const attendees = int(body.attendees, 'the number of attendees', { min: 1, max: 100_000, required: false });
    const eventType = text(body.eventType, 'the event type', { required: false, max: 80 });
    const result = await askJson<{ title?: string; items?: DraftItem[] }>(
      [
        {
          role: 'system',
          content:
            'You help customers of Eventory, an event equipment and services marketplace in Jordan, write a Request for Quotation (RFQ) that suppliers will bid on. ' +
            'From the event description, list the equipment and services suppliers should quote for, with realistic whole-number quantities for the attendee count. ' +
            'Keep each label short and generic (e.g. "Banquet chairs", "LED screen 3x2 m", "PA sound system", "Stage 6x4 m", "Event photographer"). Use 3 to 12 items. ' +
            'Reply with JSON only: {"title": string (max 60 chars), "items": [{"label": string, "quantity": integer >= 1, "notes": string (one short line, specs or "")}]}. English only.',
        },
        {
          role: 'user',
          content: `Event type: ${eventType || 'not given'}\nAttendees: ${attendees ?? 'not given'}\nDescription: ${description}`,
        },
      ],
      { model: MODELS.agent, maxTokens: 3000 },
    );
    const items = (Array.isArray(result.items) ? result.items : [])
      .map((i) => ({
        label: String(i?.label ?? '').trim().slice(0, 80),
        quantity: Math.max(1, Math.min(100_000, Math.round(Number(i?.quantity) || 1))),
        notes: String(i?.notes ?? '').trim().slice(0, 160),
      }))
      .filter((i) => i.label)
      .slice(0, 12);
    if (!items.length) bad('The AI could not draft items from that description. Add more detail and try again.');
    return { title: String(result.title ?? '').trim().slice(0, 60), items };
  },
};

const suggestBid: Feature = {
  brief: [22],
  name: 'rfq-suggest-bid',
  async handle(body) {
    const companyId = text(body.companyId, 'your company', { max: 80 });
    const days = int(body.days, 'the number of rental days', { min: 1, max: 365, required: false }) ?? 1;
    const lines = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
    if (!lines.length) bad('The RFQ has no items to price.');
    const items = lines.map((l: any, i: number) => ({
      label: text(l?.label, `item ${i + 1}`, { max: 80 }),
      quantity: int(l?.quantity, `the quantity of item ${i + 1}`, { min: 1, max: 100_000 })!,
    }));
    const budget = money(body.budget, 'the budget', { required: false });
    const catalog = (await data.products())
      .filter((p: any) => String(p.companyId) === companyId)
      .map((p: any) => ({
        id: String(p.id),
        name: p.name,
        offerType: p.offerType,
        salePrice: Number(p.salePrice) || 0,
        dailyRentalPrice: Number(p.dailyRentalPrice) || 0,
        weeklyRentalPrice: Number(p.weeklyRentalPrice) || 0,
        stock: Number(p.quantity) || 0,
      }));
    const result = await askJson<{ lines?: { label: string; unitPrice: number; productId?: string | null; note?: string }[]; terms?: string }>(
      [
        {
          role: 'system',
          content:
            'You help an Eventory supplier price a bid for a customer RFQ. Prices are in JOD. For each RFQ item, match the closest product from the supplier catalog. ' +
            'For rental products the unit price for the whole event is the daily rental price times the rental days (use the weekly price when cheaper for 7+ days). ' +
            'If nothing matches, estimate a fair Jordanian market unit price and say so in the note. Never invent catalog products. ' +
            'Reply with JSON only: {"lines": [{"label": string (the RFQ label, unchanged), "unitPrice": number, "productId": string | null, "note": string}], "terms": string (2 short sentences: delivery and setup, cancellation)}. English only.',
        },
        {
          role: 'user',
          content: JSON.stringify({ rentalDays: days, customerBudgetJod: budget ?? null, rfqItems: items, supplierCatalog: catalog }),
        },
      ],
      { model: MODELS.agent, maxTokens: 4000 },
    );
    const byLabel = new Map((result.lines ?? []).map((l) => [String(l.label).trim().toLowerCase(), l]));
    return {
      lines: items.map((item, i) => {
        const hit = byLabel.get(item.label.toLowerCase()) ?? result.lines?.[i];
        const price = Number(hit?.unitPrice);
        return {
          label: item.label,
          quantity: item.quantity,
          unitPrice: Number.isFinite(price) && price >= 0 ? Math.round(price * 1000) / 1000 : 0,
          productId: hit?.productId && catalog.some((p) => p.id === String(hit.productId)) ? String(hit.productId) : null,
          note: String(hit?.note ?? '').slice(0, 160),
        };
      }),
      terms: String(result.terms ?? '').slice(0, 600),
    };
  },
};

export default [draft, suggestBid];
