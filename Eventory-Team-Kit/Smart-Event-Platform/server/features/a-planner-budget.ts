// Brief 5: AI Budget Planner. Agent A.
// Splits the budget across venue, equipment, food, decor, photography and services, suggests
// cheaper options (renting instead of buying) and warns when the plan goes over budget.
import { bad, type Feature } from '../core/feature.ts';
import { describeEvent, readEventInput } from '../core/event-context.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { cardsForItems, catalogOverview, JSON_ONLY } from './a-planner-common.ts';

interface Plan {
  allocation: { category: string; amount: number; notes: string }[];
  estimatedNeed: number;
  savings: { idea: string; saves: number; keyword?: string }[];
  warnings: string[];
  summary: string;
}

const CATEGORIES = ['Venue', 'Equipment', 'Food and drinks', 'Decor', 'Photography', 'Other services', 'Contingency'];

const feature: Feature = {
  brief: [5],
  name: 'planner-budget',
  async handle(body) {
    const event = readEventInput(body);
    if (event.budget === undefined || event.budget <= 0) bad('Enter your total budget in JOD to plan it.');
    const plan = await askJson<Plan>(
      [
        {
          role: 'system',
          content:
            'You are a budget planner for events in Jordan on Eventory. Split the budget across these categories: ' + CATEGORIES.join(', ') + '. ' +
            'The amounts must add up to exactly the budget. Use the catalog prices to estimate what the event really needs (estimatedNeed, JOD); if that is more than the budget, warn and suggest cuts. ' +
            'Suggest money-saving ideas such as renting instead of buying, fewer guests at catering minimums, or packages, each with an estimated saving and an optional catalog keyword. ' +
            `${JSON_ONLY} Shape: {"allocation": [{"category": string, "amount": number, "notes": string}], "estimatedNeed": number, "savings": [{"idea": string, "saves": number, "keyword": string}], "warnings": [string], "summary": string (2 sentences)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\n\n${await catalogOverview()}` },
      ],
      { model: MODELS.agent },
    );
    // Make the split add up exactly (the model can be off by a little).
    const budget = event.budget!;
    let allocation = (plan.allocation ?? []).filter((a) => a && Number(a.amount) >= 0).map((a) => ({ ...a, amount: Number(a.amount) }));
    const sum = allocation.reduce((s, a) => s + a.amount, 0);
    if (sum > 0 && Math.abs(sum - budget) > 0.5) allocation = allocation.map((a) => ({ ...a, amount: Math.round((a.amount * budget) / sum) }));
    const drift = budget - allocation.reduce((s, a) => s + a.amount, 0);
    if (allocation.length) allocation[allocation.length - 1].amount = Math.round((allocation[allocation.length - 1].amount + drift) * 100) / 100;
    const estimatedNeed = Math.max(0, Number(plan.estimatedNeed) || 0);
    const warnings = [...(plan.warnings ?? [])];
    if (estimatedNeed > budget && !warnings.length) warnings.push(`The estimated cost (${estimatedNeed} JOD) is more than your budget (${budget} JOD).`);
    const savings = (plan.savings ?? []).slice(0, 5);
    return {
      budget,
      allocation: allocation.map((a) => ({ ...a, percent: Math.round((a.amount / budget) * 1000) / 10 })),
      estimatedNeed,
      overBudget: estimatedNeed > budget,
      savings,
      warnings,
      summary: plan.summary ?? '',
      cards: await cardsForItems(savings.filter((s) => s.keyword).map((s) => ({ keyword: s.keyword!, why: s.idea }))),
    };
  },
};

export default feature;
