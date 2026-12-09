// Brief 2: AI Room Scanner. Agent A (taken over from B on 2026-12-09).
// A photo of the space goes to the vision model, which estimates its size and features. Capacity per seating
// style is then computed here from the area (the model's estimate, or the customer's own measurements, which win),
// and the suggested equipment is matched to real, in-stock catalog products.
import type { Feature } from '../core/feature.ts';
import { bad, imageDataUrl, int, text } from '../core/feature.ts';
import { askJson, MODELS, type ContentPart } from '../core/llm.ts';
import { cardsForItems, catalogOverview, JSON_ONLY } from './a-planner-common.ts';

interface Scan {
  roomType: string;
  lengthM: number;
  widthM: number;
  ceilingM: number | null;
  sizeConfidence: 'low' | 'medium' | 'high';
  features: string[];
  constraints: string[];
  layout: string;
  items: { keyword: string; quantity: number; why: string }[];
  tips: string[];
}

/** Square metres per guest for common seating styles (planning rules of thumb). */
const STYLES: { style: string; m2: number }[] = [
  { style: 'Standing reception', m2: 0.9 },
  { style: 'Theatre rows', m2: 1.0 },
  { style: 'Classroom', m2: 1.9 },
  { style: 'Banquet (round tables)', m2: 1.4 },
  { style: 'Cabaret', m2: 1.7 },
  { style: 'U-shape', m2: 2.8 },
];

const num = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null;
};

const feature: Feature = {
  brief: [2],
  name: 'room-scanner',
  async handle(body) {
    const photo = imageDataUrl(body?.photo, 'a photo of the room');
    const eventType = text(body?.eventType, 'the event type', { required: true, max: 80 })!;
    const guests = int(body?.guests, 'the number of guests', { required: true, min: 1, max: 5000 })!;
    const knownLength = body?.lengthM ? num(body.lengthM, 2, 300) : null;
    const knownWidth = body?.widthM ? num(body.widthM, 2, 300) : null;
    if ((body?.lengthM && knownLength === null) || (body?.widthM && knownWidth === null)) bad('Enter the room length and width in metres, between 2 and 300.');

    const prompt: ContentPart[] = [
      {
        type: 'text',
        text:
          `You are an event-venue surveyor. Look at this photo of a space for a ${eventType} with ${guests} guests. ` +
          'Estimate its length and width in metres from visible cues (doors are about 2 m tall, chairs about 0.5 m wide, ceiling tiles 0.6 m), and say how sure you are. ' +
          'List features that matter for events (windows, pillars, stage, power outlets, doors, natural light, floor type) and constraints. ' +
          'Suggest a layout in one paragraph and the equipment to rent, with quantities for this many guests, as short catalog keywords (chair, table, speaker, projector, stage, lighting). ' +
          (knownLength && knownWidth ? `The customer measured the room as ${knownLength} m × ${knownWidth} m; use that. ` : '') +
          `${JSON_ONLY} Shape: {"roomType": string, "lengthM": number, "widthM": number, "ceilingM": number|null, "sizeConfidence": "low"|"medium"|"high", "features": [string], "constraints": [string], "layout": string, "items": [{"keyword": string, "quantity": integer, "why": string}] (3-8), "tips": [string] (2-4)}\n\n${await catalogOverview()}`,
      },
      { type: 'image_url', image_url: { url: photo } },
    ];
    const scan = await askJson<Scan>([{ role: 'user', content: prompt }], { model: MODELS.vision, backupModel: null });

    const length = knownLength ?? num(scan.lengthM, 2, 300);
    const width = knownWidth ?? num(scan.widthM, 2, 300);
    const area = length && width ? Math.round(length * width) : null;
    const capacity = area ? STYLES.map((s) => ({ style: s.style, guests: Math.floor((area * 0.8) / s.m2) })) : [];
    const fits = capacity.filter((c) => c.guests >= guests).map((c) => c.style);
    const strings = (v: unknown, n: number) => (Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, n) : []);
    const items = (Array.isArray(scan.items) ? scan.items : [])
      .filter((i) => i && i.keyword)
      .slice(0, 8)
      .map((i) => ({ keyword: String(i.keyword).slice(0, 40), quantity: Math.max(1, Math.min(5000, Math.round(Number(i.quantity) || 1))), why: String(i.why ?? '') }));

    return {
      roomType: String(scan.roomType ?? ''),
      size: {
        lengthM: length,
        widthM: width,
        ceilingM: num(scan.ceilingM, 2, 30),
        areaM2: area,
        source: knownLength && knownWidth ? 'your measurements' : 'estimated from the photo',
        confidence: knownLength && knownWidth ? 'high' : ['low', 'medium', 'high'].includes(scan.sizeConfidence) ? scan.sizeConfidence : 'low',
      },
      capacity,
      fitsGuests: area ? (fits.length ? `${guests} guests fit as: ${fits.join(', ')}.` : `${guests} guests don't fit in any seating style here; the room seats at most ${Math.max(...capacity.map((c) => c.guests))} standing.`) : 'The size could not be estimated from this photo. Enter the length and width.',
      features: strings(scan.features, 8),
      constraints: strings(scan.constraints, 6),
      layout: String(scan.layout ?? ''),
      items,
      tips: strings(scan.tips, 4),
      cards: await cardsForItems(items.map((i) => ({ keyword: i.keyword, quantity: i.quantity, why: i.why }))),
    };
  },
};

export default feature;
