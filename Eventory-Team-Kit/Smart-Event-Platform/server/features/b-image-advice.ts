// Brief 10 (AI Product Image Enhancer). Owner: Agent B.
// POST /api/ai/image-advice. Body: { image }. The vision model reviews a product photo and chooses
// which in-browser edits to apply (levels, brightness, sharpening, white background, crop). The edits
// themselves run on a canvas in the browser: NVIDIA has no image-editing model (Ghaith to choose a
// background-removal service if he wants better cut-outs).
import type { Feature } from '../core/feature.ts';
import { imageDataUrl } from '../core/feature.ts';
import { askJson, MODELS } from '../core/llm.ts';

const SYSTEM = `You review product photos for an event-equipment marketplace and choose simple automatic edits.
Judge: lighting (too dark, too bright, fine), sharpness, background (plain/studio, or busy/distracting), and whether the item fills the frame.
Reply with JSON only:
{"quality": "poor"|"fair"|"good", "issues": [string], "tips": [string] (2-4 short tips for retaking the photo),
 "edits": {"autoLevels": boolean, "brightness": integer from -30 to 30, "sharpen": integer from 0 to 70,
           "whiteBackground": boolean (true only if the background is fairly plain and different from the item),
           "crop": boolean (true if there is a lot of empty space around the item)}}
English only.`;

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

const feature: Feature = {
  brief: [10],
  name: 'image-advice',
  async handle(body) {
    const image = imageDataUrl(body.image, 'a product photo');
    const r = await askJson<any>(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: [{ type: 'text', text: 'Review this product photo.' }, { type: 'image_url', image_url: { url: image } }] },
      ],
      { model: MODELS.vision, maxTokens: 2500, temperature: 0.1 },
    );
    const e = r?.edits ?? {};
    return {
      quality: ['poor', 'fair', 'good'].includes(r?.quality) ? r.quality : 'fair',
      issues: (Array.isArray(r?.issues) ? r.issues : []).map(String).slice(0, 6),
      tips: (Array.isArray(r?.tips) ? r.tips : []).map(String).slice(0, 4),
      edits: {
        autoLevels: e.autoLevels !== false,
        brightness: clamp(e.brightness, -30, 30, 0),
        sharpen: clamp(e.sharpen, 0, 70, 25),
        whiteBackground: e.whiteBackground === true,
        crop: e.crop === true,
      },
    };
  },
};

export default feature;
