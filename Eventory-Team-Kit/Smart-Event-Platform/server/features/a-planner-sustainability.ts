// Brief 21: AI Sustainability Advisor. Agent A.
// Reusable materials, energy-efficient equipment, waste reduction and greener suppliers, with
// renting (reuse) preferred over buying single-use items, linked to real catalog items.
import type { Feature } from '../core/feature.ts';
import { describeEvent, readEventInput } from '../core/event-context.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { cardsForItems, catalogOverview, JSON_ONLY } from './a-planner-common.ts';

interface Advice {
  score: number;
  summary: string;
  actions: { area: 'materials' | 'energy' | 'waste' | 'food' | 'transport' | 'suppliers'; action: string; impact: 'low' | 'medium' | 'high'; costEffect: 'saves money' | 'about the same' | 'costs more'; keyword?: string }[];
  avoid: string[];
}

const feature: Feature = {
  brief: [21],
  name: 'planner-sustainability',
  async handle(body) {
    const event = readEventInput(body);
    const advice = await askJson<Advice>(
      [
        {
          role: 'system',
          content:
            'You are a sustainability advisor for events in Jordan. Give practical, specific actions: rent reusable equipment instead of buying single-use items, energy-efficient lighting and screens, waste and food-waste reduction (catering minimums, donation), water refill stations, shared transport, local suppliers. ' +
            'Rate how green the event is likely to be by default (score 0-100) and say what the actions would change. When an action is renting a catalog item, give a short catalog keyword. ' +
            `${JSON_ONLY} Shape: {"score": integer, "summary": string (2 sentences), "actions": [{"area": "materials"|"energy"|"waste"|"food"|"transport"|"suppliers", "action": string, "impact": "low"|"medium"|"high", "costEffect": "saves money"|"about the same"|"costs more", "keyword": string}] (5-8), "avoid": [string] (2-4 single-use items to avoid)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\n\n${await catalogOverview()}` },
      ],
      { model: MODELS.agent },
    );
    const actions = (advice.actions ?? []).filter((a) => a && a.action).slice(0, 8);
    const avoid = (Array.isArray(advice.avoid) ? advice.avoid : []).map(String).slice(0, 4);
    // Never offer to sell what the advice says to avoid (for example "replace balloons" → no balloon card).
    const avoidText = avoid.join(' ').toLowerCase();
    const isAvoided = (text: string) => {
      const t = text.toLowerCase().replace(/^test\s+/, '').trim();
      return !!t && (avoidText.includes(t) || avoid.some((a) => t.includes(a.toLowerCase().replace(/^test\s+/, '').trim())));
    };
    const wanted = actions.filter((a) => a.keyword && !isAvoided(a.keyword));
    const cards = (await cardsForItems(wanted.map((a) => ({ keyword: a.keyword!, why: a.action })))).filter((c) => !isAvoided(c.title));
    return {
      score: Math.max(0, Math.min(100, Math.round(Number(advice.score) || 0))),
      summary: advice.summary ?? '',
      actions,
      avoid,
      cards,
    };
  },
};

export default feature;
