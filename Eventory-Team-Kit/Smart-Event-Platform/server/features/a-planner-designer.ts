// Brief 1: AI Event Designer. Agent A.
// Event type, guests, venue area or photo, style and budget → a layout (tables, chairs, stage,
// screens, lighting, sound, decor) and the real equipment to build it, with buy or rent options.
import type { Feature } from '../core/feature.ts';
import { imageDataUrl } from '../core/feature.ts';
import { describeEvent, readEventInput } from '../core/event-context.ts';
import { askJson, MODELS, type ContentPart } from '../core/llm.ts';
import { cardsForItems, catalogOverview, JSON_ONLY } from './a-planner-common.ts';

interface Design {
  concept: string;
  layout: { zone: string; arrangement: string }[];
  items: { item: string; keyword: string; quantity: number; why: string }[];
  styleTips: string[];
}

const feature: Feature = {
  brief: [1],
  name: 'planner-designer',
  async handle(body) {
    const event = readEventInput(body);
    const photo = body.photo ? imageDataUrl(body.photo, 'a venue photo') : null;
    const catalog = await catalogOverview();
    const prompt: ContentPart[] = [
      {
        type: 'text',
        text:
          `${describeEvent(event)}\n\n${catalog}\n\n` +
          (photo ? 'A photo of the venue is attached: use what you see (shape, size, existing furniture, light).\n' : '') +
          'Design this event.',
      },
    ];
    if (photo) prompt.push({ type: 'image_url', image_url: { url: photo } });
    const design = await askJson<Design>(
      [
        {
          role: 'system',
          content:
            'You are an event designer for Eventory in Jordan. Propose a practical layout and the equipment to build it, sized for the guest count. ' +
            'Prefer items that exist in the catalog; "keyword" is a short English search word for the catalog (e.g. "chair", "table", "projector", "speaker", "tent"). ' +
            `${JSON_ONLY} Shape: {"concept": string (2 sentences), "layout": [{"zone": string, "arrangement": string}] (4-7 zones: seating, stage, screens, lighting, sound, decor, entrance...), "items": [{"item": string, "keyword": string, "quantity": integer, "why": string}] (5-10), "styleTips": [string] (2-4)}`,
        },
        { role: 'user', content: prompt },
      ],
      { model: photo ? MODELS.vision : MODELS.agent, backupModel: photo ? null : undefined },
    );
    const items = (design.items ?? []).filter((i) => i && i.keyword).slice(0, 10);
    return {
      concept: design.concept ?? '',
      layout: (design.layout ?? []).slice(0, 8),
      items,
      styleTips: (design.styleTips ?? []).slice(0, 4),
      cards: await cardsForItems(items),
    };
  },
};

export default feature;
