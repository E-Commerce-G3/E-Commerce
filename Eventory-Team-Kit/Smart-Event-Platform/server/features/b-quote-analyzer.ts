// Brief 18 (AI Contract & Quote Analyzer). Owner: Agent B.
// POST /api/ai/quote-analyzer. Body: { offers: [{ name, text?, image? }], context? }.
// Each offer is pasted text or a photo/scan of a quote or contract (base64 data URL).
// Extracts key figures, flags hidden or extra costs and risky terms, then compares the offers.
import type { Feature } from '../core/feature.ts';
import { bad, imageDataUrl, text } from '../core/feature.ts';
import { askJson, MODELS, type ContentPart } from '../core/llm.ts';

export interface OfferAnalysis {
  name: string;
  documentType: string;
  total: number | null;
  items: { label: string; quantity: number | null; price: number | null }[];
  deposit: number | null;
  deliveryFee: number | null;
  validUntil: string | null;
  paymentTerms: string;
  cancellationPolicy: string;
  hiddenCosts: string[];
  keyTerms: string[];
  risks: string[];
  missing: string[];
}

export interface QuoteAnalysis {
  offers: OfferAnalysis[];
  recommended: string | null;
  reasons: string[];
  summary: string;
}

const SYSTEM = `You analyse supplier quotations, rental agreements and service contracts for customers of Eventory, an event equipment and services marketplace in Jordan (currency JOD unless the document says otherwise).
For EACH offer, extract: the document type, line items with quantity and price, total, deposit, delivery fee, validity date (YYYY-MM-DD or null), payment terms and cancellation policy (short summaries).
Then list:
- hiddenCosts: extra or unclear charges (setup, transport, overtime, VAT not included, damage waivers, fuel, late return fees, "prices subject to change", anything not in the total).
- keyTerms: important contractual terms the customer should notice (liability, insurance, damage, minimum rental period, exclusivity).
- risks: unfavourable or vague terms, e.g. no cancellation refund, deposit not refundable, unlimited liability, no delivery date.
- missing: information a good quote should contain but this one lacks.
Only report what the documents say or clearly imply; never invent numbers (use null).
If there are 2+ offers, recommend the best one for the customer's context and give 2-4 concrete reasons. With one offer, set "recommended" to null and use "reasons" for what to negotiate.
Reply with JSON only:
{"offers":[{"name":string,"documentType":string,"total":number|null,"items":[{"label":string,"quantity":number|null,"price":number|null}],"deposit":number|null,"deliveryFee":number|null,"validUntil":string|null,"paymentTerms":string,"cancellationPolicy":string,"hiddenCosts":[string],"keyTerms":[string],"risks":[string],"missing":[string]}],"recommended":string|null,"reasons":[string],"summary":string}
Use the offer names exactly as given. English only.`;

const feature: Feature = {
  brief: [18],
  name: 'quote-analyzer',
  async handle(body) {
    const raw = Array.isArray(body.offers) ? body.offers : [];
    if (!raw.length) bad('Add at least one quote or contract to analyse.');
    if (raw.length > 4) bad('Compare at most 4 documents at a time.');
    const context = text(body.context, 'your event details', { required: false, max: 600 });
    const parts: ContentPart[] = [];
    let hasImage = false;
    raw.forEach((offer: any, i: number) => {
      const name = text(offer?.name, `a name for document ${i + 1}`, { max: 80 });
      const content = text(offer?.text, `the text of "${name}"`, { required: false, max: 12_000 });
      const image = offer?.image ? imageDataUrl(offer.image, `a photo of "${name}"`) : '';
      if (!content && !image) bad(`Paste the text or upload a photo of "${name}".`);
      parts.push({ type: 'text', text: `--- Offer "${name}" ---\n${content || '(see the attached image)'}` });
      if (image) {
        hasImage = true;
        parts.push({ type: 'image_url', image_url: { url: image } });
      }
    });
    if (context) parts.push({ type: 'text', text: `Customer context: ${context}` });
    const result = await askJson<QuoteAnalysis>(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: parts },
      ],
      { model: hasImage ? MODELS.vision : MODELS.agent, maxTokens: 5000, temperature: 0.2 },
    );
    return normalise(result, raw.map((o: any) => String(o.name).trim()));
  },
};

const num = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const strings = (v: unknown, max = 8) =>
  (Array.isArray(v) ? v : []).map((s) => String(s ?? '').trim()).filter(Boolean).slice(0, max);

function normalise(result: QuoteAnalysis, names: string[]): QuoteAnalysis {
  const offers = (Array.isArray(result?.offers) ? result.offers : []).slice(0, names.length).map((o, i) => ({
    name: names.includes(String(o?.name)) ? String(o.name) : names[i],
    documentType: String(o?.documentType ?? 'Quote').slice(0, 60),
    total: num(o?.total),
    items: (Array.isArray(o?.items) ? o.items : []).slice(0, 30).map((it) => ({
      label: String(it?.label ?? '').slice(0, 100),
      quantity: num(it?.quantity),
      price: num(it?.price),
    })),
    deposit: num(o?.deposit),
    deliveryFee: num(o?.deliveryFee),
    validUntil: /^\d{4}-\d{2}-\d{2}$/.test(String(o?.validUntil)) ? String(o.validUntil) : null,
    paymentTerms: String(o?.paymentTerms ?? '').slice(0, 400),
    cancellationPolicy: String(o?.cancellationPolicy ?? '').slice(0, 400),
    hiddenCosts: strings(o?.hiddenCosts),
    keyTerms: strings(o?.keyTerms),
    risks: strings(o?.risks),
    missing: strings(o?.missing),
  }));
  if (!offers.length) bad('The AI could not read these documents. Paste clearer text or a sharper photo.');
  const recommended = names.includes(String(result?.recommended)) ? String(result.recommended) : null;
  return { offers, recommended, reasons: strings(result?.reasons, 5), summary: String(result?.summary ?? '').slice(0, 800) };
}

export default feature;
