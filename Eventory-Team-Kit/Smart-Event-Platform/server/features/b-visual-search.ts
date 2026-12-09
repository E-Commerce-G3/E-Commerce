// Brief 15 (AI Visual Product Search). Owner: Agent B.
// POST /api/ai/visual-search. Body: { image, offerType? }.
// The vision model identifies the item in the photo; the server searches the real catalog with the
// keywords it gives and returns product cards (view, rent dates, add to cart).
import type { Feature } from '../core/feature.ts';
import { bad, imageDataUrl } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { companyNames, productCard, searchProducts } from '../core/tools.ts';

const SYSTEM = `You identify event equipment in a customer's photo (chairs, tables, lighting, stages, screens, sound, tents, decor, tableware...) so a marketplace can find similar products.
Reply with JSON only:
{"isEquipment": boolean, "itemType": string (generic name, e.g. "Chiavari chair"), "description": string (one sentence: style, colour, material),
 "attributes": [string] (3-6 visible features), "queries": [string] (2-4 short English search keywords from specific to generic, e.g. ["chiavari chair", "banquet chair", "chair"])}
English only.`;

const feature: Feature = {
  brief: [15],
  name: 'visual-search',
  async handle(body) {
    const image = imageDataUrl(body.image, 'a photo of the item');
    const offerType = ['sale', 'rent'].includes(body.offerType) ? body.offerType : undefined;
    const r = await askJson<any>(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: [{ type: 'text', text: 'What item is this?' }, { type: 'image_url', image_url: { url: image } }] },
      ],
      { model: MODELS.vision, maxTokens: 2500, temperature: 0.1 },
    );
    if (r?.isEquipment === false) bad("We couldn't recognise event equipment in this photo. Try a clearer photo of a single item.");
    const queries: string[] = (Array.isArray(r?.queries) ? r.queries : []).map((q: unknown) => String(q).slice(0, 60)).filter(Boolean).slice(0, 4);
    if (!queries.length && r?.itemType) queries.push(String(r.itemType));

    // Most specific query first; keep the order products were found in.
    const found = new Map<string, number>();
    for (const [rank, query] of queries.entries()) {
      for (const p of await searchProducts({ query, offer_type: offerType, limit: 8 })) {
        if (!found.has(p.id)) found.set(p.id, rank);
      }
    }
    const [all, names] = await Promise.all([data.customerProducts(), companyNames()]);
    const byId = new Map(all.map((p: any) => [String(p.id), p]));
    const cards = [...found.entries()]
      .sort((a, b) => a[1] - b[1])
      .slice(0, 8)
      .map(([id, rank]) => {
        const p = byId.get(id);
        return productCard(p, names.get(String(p.companyId)), { note: rank === 0 ? 'Close match' : `Similar: matched "${queries[rank]}"` });
      });
    return {
      itemType: String(r?.itemType ?? '').slice(0, 80),
      description: String(r?.description ?? '').slice(0, 300),
      attributes: (Array.isArray(r?.attributes) ? r.attributes : []).map(String).slice(0, 6),
      queries,
      cards,
    };
  },
};

export default feature;
