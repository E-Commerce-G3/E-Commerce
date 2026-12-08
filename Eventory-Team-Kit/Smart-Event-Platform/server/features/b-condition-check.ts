// Brief 11 (AI Equipment Condition Checker). Owner: Agent B.
// POST /api/ai/condition-check. Body: { image, productName? }.
// Looks for visible scratches, dents, stains, missing parts and wear, and suggests an initial
// condition rating. The company confirms the real condition; the AI only sees the photo.
import type { Feature } from '../core/feature.ts';
import { imageDataUrl, text } from '../core/feature.ts';
import { askJson, MODELS } from '../core/llm.ts';

const RATINGS = ['new', 'good', 'fair', 'worn', 'damaged'] as const;
type Rating = (typeof RATINGS)[number];

interface Finding {
  issue: string;
  location: string;
  severity: 'minor' | 'moderate' | 'severe';
}

const SYSTEM = `You inspect photos of event equipment (chairs, tables, screens, speakers, lighting, stages, decor) for a rental marketplace.
Look only at what is visible. Report scratches, dents, chips, cracks, stains, rust, fading, tears, loose or missing parts, exposed wiring and general wear.
Suggest one condition rating:
- "new": no visible marks at all.
- "good": light signs of use, nothing a customer would mind.
- "fair": clearly used; small scratches or marks visible up close.
- "worn": obvious wear, stains or several scratches; still works.
- "damaged": broken, cracked, torn, missing parts or unsafe.
Reply with JSON only:
{"isEquipment": boolean, "itemType": string, "rating": "new"|"good"|"fair"|"worn"|"damaged", "confidence": "low"|"medium"|"high",
 "findings": [{"issue": string, "location": string, "severity": "minor"|"moderate"|"severe"}],
 "summary": string (one sentence), "photoQuality": string (say if the photo is too dark, blurry or doesn't show the whole item),
 "rentalAdvice": string (one sentence: fine to rent, clean first, repair first, or don't rent)}
If the photo doesn't show equipment, set isEquipment false. English only.`;

const feature: Feature = {
  brief: [11],
  name: 'condition-check',
  async handle(body) {
    const image = imageDataUrl(body.image, 'a photo of the equipment');
    const productName = text(body.productName, 'the product name', { required: false, max: 120 });
    const r = await askJson<any>(
      [
        { role: 'system', content: SYSTEM },
        {
          role: 'user',
          content: [
            { type: 'text', text: productName ? `The item should be: ${productName}.` : 'Inspect this item.' },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ],
      { model: MODELS.vision, maxTokens: 3000, temperature: 0.1 },
    );
    const rating: Rating = RATINGS.includes(r?.rating) ? r.rating : 'fair';
    const findings: Finding[] = (Array.isArray(r?.findings) ? r.findings : []).slice(0, 10).map((f: any) => ({
      issue: String(f?.issue ?? '').slice(0, 120),
      location: String(f?.location ?? '').slice(0, 80),
      severity: ['minor', 'moderate', 'severe'].includes(f?.severity) ? f.severity : 'minor',
    })).filter((f: Finding) => f.issue);
    return {
      isEquipment: r?.isEquipment !== false,
      itemType: String(r?.itemType ?? '').slice(0, 80),
      rating,
      confidence: ['low', 'medium', 'high'].includes(r?.confidence) ? r.confidence : 'low',
      findings,
      summary: String(r?.summary ?? '').slice(0, 300),
      photoQuality: String(r?.photoQuality ?? '').slice(0, 200),
      rentalAdvice: String(r?.rentalAdvice ?? '').slice(0, 200),
    };
  },
};

export default feature;
