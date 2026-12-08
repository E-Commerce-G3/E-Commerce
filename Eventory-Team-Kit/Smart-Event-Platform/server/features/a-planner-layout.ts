// Brief 17: AI Venue Layout Optimizer. Agent A.
// Room size, capacity and requirements → seating style, a to-scale floor plan (drawn by the page
// as SVG), capacity checks with standard space-per-person figures, and safety and access notes.
import { bad, type Feature } from '../core/feature.ts';
import { describeEvent, readEventInput } from '../core/event-context.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { JSON_ONLY } from './a-planner-common.ts';

// Common planning figures, m² per person (industry rules of thumb).
const SPACE_PER_PERSON: Record<string, number> = { theatre: 0.8, classroom: 1.6, banquet: 1.2, cabaret: 1.5, cocktail: 0.9, 'u-shape': 2.5, boardroom: 2.3 };

interface Element {
  kind: 'stage' | 'screen' | 'table' | 'chair-row' | 'buffet' | 'bar' | 'dance-floor' | 'entrance' | 'exit' | 'registration' | 'sound' | 'aisle' | 'other';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const feature: Feature = {
  brief: [17],
  name: 'planner-layout',
  async handle(body) {
    const event = readEventInput(body);
    const length = Number(body.length);
    const width = Number(body.width);
    if (!Number.isFinite(length) || !Number.isFinite(width) || length < 3 || width < 3 || length > 300 || width > 300) {
      bad('Enter the room length and width in metres (each between 3 and 300).');
    }
    const requirements: string[] = Array.isArray(body.requirements)
      ? body.requirements.map((r: unknown) => String(r).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : [];
    const area = Math.round(length * width * 10) / 10;
    const capacityByStyle = Object.fromEntries(
      Object.entries(SPACE_PER_PERSON).map(([style, m2]) => [style, Math.floor((area * 0.75) / m2)]), // 25% for stage, aisles, service
    );

    const plan = await askJson<{ style: string; summary: string; elements: Element[]; safety: string[]; accessibility: string[] }>(
      [
        {
          role: 'system',
          content:
            `You plan floor layouts. The room is ${length} m (x, left to right) by ${width} m (y, top to bottom); the entrance is on the bottom wall unless said otherwise. ` +
            'Choose the best seating style for the event and guest count, then place elements as rectangles in metres inside the room (0 ≤ x, x + w ≤ length, 0 ≤ y, y + h ≤ width), without overlaps except aisles. ' +
            'Group seating into blocks (one rectangle per table group or chair block, label it with the count, e.g. "Rows A–F, 72 chairs"). Keep 1.2 m main aisles and clear paths to at least two exits. ' +
            `${JSON_ONLY} Shape: {"style": one of ${Object.keys(SPACE_PER_PERSON).join('|')}, "summary": string (2 sentences), "elements": [{"kind": "stage"|"screen"|"table"|"chair-row"|"buffet"|"bar"|"dance-floor"|"entrance"|"exit"|"registration"|"sound"|"aisle"|"other", "label": string, "x": number, "y": number, "w": number, "h": number}] (6-25), "safety": [string] (2-4), "accessibility": [string] (2-3)}`,
        },
        {
          role: 'user',
          content: `${describeEvent(event)}\nRoom: ${length} × ${width} m = ${area} m². Requirements: ${requirements.join(', ') || 'none given'}.\nCapacity by style (after 25% for stage, aisles and service): ${JSON.stringify(capacityByStyle)}`,
        },
      ],
      { model: MODELS.agent },
    );

    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const elements = (plan.elements ?? [])
      .filter((e) => e && [e.x, e.y, e.w, e.h].every((n) => Number.isFinite(Number(n))))
      .map((e) => {
        const w = clamp(Number(e.w), 0.3, length);
        const h = clamp(Number(e.h), 0.3, width);
        return { kind: e.kind ?? 'other', label: String(e.label ?? '').slice(0, 60), x: clamp(Number(e.x), 0, length - w), y: clamp(Number(e.y), 0, width - h), w, h };
      })
      .slice(0, 30);
    const style = SPACE_PER_PERSON[plan.style] ? plan.style : 'banquet';
    const fits = capacityByStyle[style] >= event.guests;
    return {
      room: { length, width, area },
      style,
      capacity: capacityByStyle[style],
      capacityByStyle,
      fits,
      summary: plan.summary ?? '',
      elements,
      safety: (plan.safety ?? []).slice(0, 4),
      accessibility: (plan.accessibility ?? []).slice(0, 3),
      warning: fits ? null : `A ${style} layout fits about ${capacityByStyle[style]} guests here, fewer than your ${event.guests}. Choose a larger room or a denser style.`,
    };
  },
};

export default feature;
