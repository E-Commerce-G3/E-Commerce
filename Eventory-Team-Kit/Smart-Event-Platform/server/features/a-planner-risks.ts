// Brief 20: AI Risk & Contingency Planner. Agent A.
// Supplier cancellations, equipment failures, delivery delays, weather and schedule conflicts:
// likelihood, impact and a concrete backup plan for each, using what Eventory actually offers.
import type { Feature } from '../core/feature.ts';
import { describeEvent, eventById, linkedToEvent, readEventInput } from '../core/event-context.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { cardsForItems, catalogOverview, JSON_ONLY } from './a-planner-common.ts';

interface Risk {
  risk: string;
  category: 'supplier' | 'equipment' | 'delivery' | 'weather' | 'schedule' | 'budget' | 'safety' | 'other';
  likelihood: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  mitigation: string;
  backup: string;
  backupKeyword?: string;
}

const feature: Feature = {
  brief: [20],
  name: 'planner-risks',
  async handle(body) {
    const event = readEventInput(body);
    // If the customer picked one of their events, include what is already booked for it.
    let booked = '';
    if (typeof body.eventId === 'string' && body.eventId) {
      await eventById(body.eventId);
      const linked = await linkedToEvent(body.eventId);
      booked = `Already booked for this event: ${linked.rentals.length} rental(s), ${linked.orders.length} order(s), ${linked.bookings.length} booking(s) from ${linked.suppliers.length} supplier(s) (${linked.suppliers.map((s) => s.name).join(', ') || 'none'}). Rentals: ${JSON.stringify(linked.rentals.map((r) => ({ productId: r.productId, quantity: r.quantity, startDate: r.startDate, status: r.status })))}`;
    }
    const plan = await askJson<{ risks: Risk[]; summary: string; checklist: string[] }>(
      [
        {
          role: 'system',
          content:
            'You are a risk planner for events in Jordan. Consider supplier cancellations, equipment failure, delivery delays, weather (outdoor events, the season of the date), schedule conflicts, budget overruns and safety. ' +
            'For each risk give likelihood, impact, a mitigation to do now, and a concrete backup on the day; when the backup is renting spare equipment, give a short catalog keyword. Rank from the most serious. ' +
            `${JSON_ONLY} Shape: {"summary": string (2 sentences), "risks": [{"risk": string, "category": "supplier"|"equipment"|"delivery"|"weather"|"schedule"|"budget"|"safety"|"other", "likelihood": "low"|"medium"|"high", "impact": "low"|"medium"|"high", "mitigation": string, "backup": string, "backupKeyword": string}] (5-8), "checklist": [string] (4-6 things to confirm the week before)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\n${booked}\n\n${await catalogOverview()}` },
      ],
      { model: MODELS.agent },
    );
    const level = { low: 1, medium: 2, high: 3 } as const;
    const risks = (plan.risks ?? [])
      .filter((r) => r && r.risk)
      .map((r) => ({ ...r, score: (level[r.likelihood] ?? 2) * (level[r.impact] ?? 2) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    return {
      summary: plan.summary ?? '',
      risks,
      checklist: (plan.checklist ?? []).slice(0, 6),
      cards: await cardsForItems(risks.filter((r) => r.backupKeyword).map((r) => ({ keyword: r.backupKeyword!, why: `backup: ${r.risk}` }))),
    };
  },
};

export default feature;
