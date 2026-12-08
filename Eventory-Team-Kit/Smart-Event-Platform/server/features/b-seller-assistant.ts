// Brief 9 (AI Seller Assistant). Owner: Agent B.
// POST /api/ai/seller-assistant. Body: { image, notes? }.
// From a new product photo: name, description, category, keywords, visible specifications, offer
// type and a starting price based on similar products in the catalog. The company reviews it all
// and publishes through Saif's ProductsApi in the browser.
import type { Feature } from '../core/feature.ts';
import { bad, imageDataUrl, text } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { searchProducts } from '../core/tools.ts';

const SYSTEM = `You help event-equipment companies on Eventory (a marketplace in Jordan, prices in JOD) list a new product from its photo.
Describe only what is visible; do not invent brands or model numbers you cannot read.
Reply with JSON only:
{"isEquipment": boolean,
 "name": string (short catalog name, max 60 chars, e.g. "White Chiavari Chair"),
 "description": string (2-3 sentences for customers: what it is, look, typical event use),
 "category": string (one generic category, e.g. "Chairs", "Tables", "Sound", "Lighting", "Screens & Projectors", "Stages", "Tents", "Decor"),
 "keywords": [string] (5-8 search keywords),
 "specifications": {string: string} (only visible facts: color, material, style, approximate size, quantity in photo),
 "offerType": "sale" | "rent" | "both" (equipment usually rented for events: rent or both),
 "condition": "new" | "used",
 "searchQuery": string (1-2 words to find similar products, e.g. "chair"),
 "estimate": {"salePrice": number, "dailyRentalPrice": number} (fair Jordanian market prices in JOD per unit)}
English only.`;

const median = (xs: number[]) => {
  const s = xs.filter((x) => x > 0).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (n: number) => Math.round(n * 2) / 2; // to the nearest 0.5 JOD

const feature: Feature = {
  brief: [9],
  name: 'seller-assistant',
  async handle(body) {
    const image = imageDataUrl(body.image, 'a product photo');
    const notes = text(body.notes, 'notes', { required: false, max: 500 });
    const r = await askJson<any>(
      [
        { role: 'system', content: SYSTEM },
        {
          role: 'user',
          content: [
            { type: 'text', text: notes ? `Seller notes: ${notes}` : 'Draft the listing for this product.' },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ],
      { model: MODELS.vision, maxTokens: 3500, temperature: 0.2 },
    );
    if (r?.isEquipment === false) bad("This photo doesn't seem to show event equipment. Upload a clear photo of the product.");

    // Starting price from similar catalog products, falling back to the AI's market estimate.
    const query = String(r?.searchQuery || r?.category || r?.name || '').slice(0, 60);
    const similar = query ? await searchProducts({ query, limit: 6 }).catch(() => []) : [];
    const sale = median(similar.map((p: any) => Number(p.salePrice) || 0));
    const daily = median(similar.map((p: any) => Number(p.dailyRentalPrice) || 0));
    const est = r?.estimate ?? {};
    const salePrice = round(sale ?? Math.max(0, Number(est.salePrice) || 0));
    const dailyRentalPrice = round(daily ?? Math.max(0, Number(est.dailyRentalPrice) || 0));
    const basis = sale !== null || daily !== null ? `Median of ${similar.length} similar product(s) on Eventory` : 'AI market estimate (no similar products on Eventory yet)';

    const categories = await data.categories().catch(() => []);
    const wanted = String(r?.category ?? '').toLowerCase();
    const match = categories.find((c: any) => {
      const n = String(c.name ?? '').toLowerCase();
      return n && wanted && (n === wanted || n.includes(wanted) || wanted.includes(n));
    });

    const specs = r?.specifications && typeof r.specifications === 'object' ? r.specifications : {};
    return {
      name: String(r?.name ?? '').slice(0, 60),
      description: String(r?.description ?? '').slice(0, 600),
      category: String(r?.category ?? '').slice(0, 60),
      categoryId: match ? String(match.id) : '',
      keywords: (Array.isArray(r?.keywords) ? r.keywords : []).map(String).slice(0, 8),
      specifications: Object.fromEntries(Object.entries(specs).slice(0, 10).map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 80)])),
      offerType: ['sale', 'rent', 'both'].includes(r?.offerType) ? r.offerType : 'both',
      condition: r?.condition === 'used' ? 'used' : 'new',
      pricing: {
        salePrice,
        dailyRentalPrice,
        weeklyRentalPrice: round(dailyRentalPrice * 5),
        basis,
        similar: similar.slice(0, 4).map((p: any) => ({ id: p.id, name: p.name, company: p.company, salePrice: p.salePrice, dailyRentalPrice: p.dailyRentalPrice })),
      },
    };
  },
};

export default feature;
