// Brief 16: AI Event Feasibility Analyzer. Agent A.
// Checks the plan against real stock, venues, catering and prices on Eventory, then scores feasibility
// and lists challenges, budget limits and resource gaps before the customer books.
//
// The facts and the score are computed here from live MockAPI data, so the same plan always gets
// the same score. The model makes one call to write the verdict, challenges and next steps from them.
import type { Feature } from '../core/feature.ts';
import { bad } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { describeEvent, readEventInput, type EventInput } from '../core/event-context.ts';
import { askJson } from '../core/llm.ts';
import {
  availableForRent,
  companyNames,
  productCard,
  RENTAL_DELIVERY_FEE,
  rentalQuote,
  searchProducts,
  serviceCard,
  todayIso,
  type Card,
} from '../core/tools.ts';
import { JSON_ONLY } from './a-planner-common.ts';

const DAY_MS = 86_400_000;
const round = (v: number) => Math.round(v);

interface Gap {
  need: string;
  problem: string;
  suggestion: string;
}

interface EquipmentFact {
  need: string;
  requested: number;
  product?: any;
  available: number;
  cost: number;
}

interface Facts {
  leadDays?: number;
  venue: { ok: boolean; choice?: any; cost: number; priced: boolean; note: string };
  catering: { ok: boolean; choice?: any; cost: number; priced: boolean; note: string };
  equipment: EquipmentFact[];
  estimate: number;
  gaps: Gap[];
  penalties: string[];
  score: number;
}

/** True when a venue or caterer can serve the date: it lists the date, or lists no dates at all. */
const freeOn = (r: any, date?: string) =>
  !date || !Array.isArray(r.availableDates) || r.availableDates.length === 0 || r.availableDates.includes(date);

function equipmentNeeds(e: EventInput): { need: string; keyword: string; quantity: number }[] {
  const needs = [
    { need: 'Seating', keyword: 'chair', quantity: e.guests },
    { need: 'Tables', keyword: 'table', quantity: Math.ceil(e.guests / 8) },
    { need: 'Sound', keyword: 'speaker', quantity: e.guests > 150 ? 2 : 1 },
  ];
  if (/conference|seminar|workshop|meeting|training|launch|corporate|exhibition|lecture|summit/i.test(`${e.type} ${e.needs ?? ''}`)) {
    needs.push({ need: 'Screen or projector', keyword: 'projector', quantity: 1 });
  }
  return needs;
}

async function gatherFacts(e: EventInput): Promise<Facts> {
  const [venues, catering] = await Promise.all([data.venues().catch(() => []), data.catering().catch(() => [])]);
  const gaps: Gap[] = [];
  const penalties: string[] = [];
  let score = 100;
  const lose = (points: number, why: string) => {
    score -= points;
    penalties.push(`-${points}: ${why}`);
  };

  // Lead time.
  let leadDays: number | undefined;
  if (e.date) {
    leadDays = Math.round((Date.parse(`${e.date}T00:00:00Z`) - Date.parse(`${todayIso()}T00:00:00Z`)) / DAY_MS);
    if (leadDays < 7) lose(20, `only ${leadDays} days until the event`);
    else if (leadDays < 21) lose(10, `only ${leadDays} days until the event`);
  } else {
    lose(5, 'no date, so availability on the day could not be checked');
  }

  // Venue: big enough, free on the date, cheapest first.
  const bigEnough = venues.filter((v: any) => Number(v.capacity) >= e.guests).sort((a: any, b: any) => Number(a.price) - Number(b.price));
  const venueChoice = bigEnough.find((v: any) => freeOn(v, e.date));
  let venueNote: string;
  if (venueChoice) {
    venueNote = `${venueChoice.name}: capacity ${venueChoice.capacity}, ${venueChoice.price} JOD${e.date ? `, free on ${e.date}` : ''}`;
  } else if (bigEnough.length) {
    venueNote = `${bigEnough.length} venue(s) seat ${e.guests}, but none lists ${e.date} as free`;
    lose(25, 'no suitable venue free on the date');
    gaps.push({ need: 'Venue', problem: venueNote, suggestion: `Move the date to one the venue lists (${bigEnough[0].availableDates?.slice(0, 3).join(', ')}), or book a venue outside Eventory.` });
  } else {
    const largest = Math.max(0, ...venues.map((v: any) => Number(v.capacity) || 0));
    venueNote = venues.length ? `No venue on Eventory seats ${e.guests} (largest: ${largest})` : 'No venues on Eventory';
    lose(30, 'no venue large enough');
    gaps.push({ need: 'Venue', problem: venueNote, suggestion: largest ? `Cut the guest list to ${largest}, or book a larger venue outside Eventory.` : 'Book a venue outside Eventory.' });
  }
  // Price the venue even when it is not free on the date, so the budget never leaves it out.
  const venuePriced = venueChoice ?? bigEnough[0];
  const venueCost = venuePriced ? Number(venuePriced.price) || 0 : 0;

  // Catering: free on the date, cheapest for this many guests.
  const cateringCost = (c: any) => (Number(c.pricePerPerson) || 0) * Math.max(e.guests, Number(c.minimumOrder) || 0);
  const caterers = catering.filter((c: any) => freeOn(c, e.date)).sort((a: any, b: any) => cateringCost(a) - cateringCost(b));
  const cateringChoice = caterers[0];
  let cateringNote: string;
  if (cateringChoice) {
    cateringNote = `${cateringChoice.name}: ${cateringChoice.pricePerPerson} JOD per person × ${Math.max(e.guests, Number(cateringChoice.minimumOrder) || 0)}`;
  } else if (catering.length) {
    cateringNote = `No caterer lists ${e.date} as free`;
    lose(10, 'no catering free on the date');
    gaps.push({ need: 'Catering', problem: cateringNote, suggestion: 'Pick one of the dates the caterers list, or book catering outside Eventory.' });
  } else {
    cateringNote = 'No catering on Eventory';
    lose(15, 'no catering on Eventory');
    gaps.push({ need: 'Catering', problem: cateringNote, suggestion: 'Book catering outside Eventory.' });
  }
  const cateringPriced = cateringChoice ?? [...catering].sort((a: any, b: any) => cateringCost(a) - cateringCost(b))[0];
  const cateringTotal = cateringPriced ? cateringCost(cateringPriced) : 0;

  // Equipment: the rentable product with the most units free on the date.
  const allProducts = await data.customerProducts();
  const byId = new Map(allProducts.map((p: any) => [String(p.id), p]));
  const equipment: EquipmentFact[] = [];
  for (const need of equipmentNeeds(e)) {
    const found = (await searchProducts({ query: need.keyword, offer_type: 'rent', limit: 5 })).map((f: any) => byId.get(String(f.id))).filter(Boolean);
    let best: any;
    let bestFree = -1;
    for (const p of found) {
      const free = e.date ? await availableForRent(p, e.date, e.date) : Number(p.quantity) || 0;
      if (free > bestFree) {
        best = p;
        bestFree = free;
      }
    }
    const available = Math.max(0, bestFree);
    const quote = best && available > 0 ? rentalQuote(best, 1, Math.min(need.quantity, available)) : null;
    const cost = quote ? quote.rentalCost + RENTAL_DELIVERY_FEE : 0;
    equipment.push({ need: need.need, requested: need.quantity, product: best, available, cost });
    if (!best) {
      lose(10, `no ${need.keyword} to rent on Eventory`);
      gaps.push({ need: need.need, problem: `No ${need.keyword} to rent on Eventory`, suggestion: `Rent ${need.quantity} ${need.keyword}(s) from another supplier.` });
    } else if (available < need.quantity) {
      lose(available === 0 ? 10 : 6, `${need.keyword}: ${available} of ${need.quantity} free`);
      gaps.push({
        need: need.need,
        problem: `${best.name}: ${available} free${e.date ? ` on ${e.date}` : ' in stock'}, ${need.quantity} needed`,
        suggestion: `Rent the ${need.quantity - available} missing from another supplier, or change the date.`,
      });
    }
  }

  // Budget: everything priced above, against the customer's budget.
  const estimate = round(venueCost + cateringTotal + equipment.reduce((s, x) => s + x.cost, 0));
  if (e.budget !== undefined) {
    const ratio = e.budget > 0 ? estimate / e.budget : Infinity;
    if (ratio > 1.5) lose(30, `estimate ${estimate} JOD is more than 1.5× the budget`);
    else if (ratio > 1.15) lose(20, `estimate ${estimate} JOD is over the budget`);
    else if (ratio > 1) lose(10, `estimate ${estimate} JOD is slightly over the budget`);
    if (ratio > 1) gaps.push({ need: 'Budget', problem: `Estimated ${estimate} JOD against a budget of ${e.budget} JOD`, suggestion: `Raise the budget by about ${estimate - e.budget} JOD, or cut guests or extras.` });
  }

  return {
    leadDays,
    venue: { ok: !!venueChoice, choice: venueChoice, cost: venueCost, priced: !!venuePriced, note: venueNote },
    catering: { ok: !!cateringChoice, choice: cateringChoice, cost: cateringTotal, priced: !!cateringPriced, note: cateringNote },
    equipment,
    estimate,
    gaps,
    penalties,
    score: Math.max(0, Math.min(100, score)),
  };
}

function budgetLine(e: EventInput, f: Facts): string {
  const label = (name: string, x: Facts['venue']) =>
    !x.priced ? `${name} not priced (none on Eventory)` : `${name} ${round(x.cost)}${x.ok ? '' : ' (price of one not free on your date)'}`;
  const parts = [
    label('venue', f.venue),
    label('catering', f.catering),
    `equipment rental ${round(f.equipment.reduce((s, x) => s + x.cost, 0))}`,
  ].join(', ');
  const against = e.budget !== undefined ? ` against a budget of ${e.budget} JOD (${f.estimate <= e.budget ? `${round(e.budget - f.estimate)} JOD left` : `${round(f.estimate - e.budget)} JOD over`})` : '';
  return `Estimated ${f.estimate} JOD at Eventory prices (${parts})${against}. Staff, decor and permits are not included.`;
}

function factsForModel(e: EventInput, f: Facts): string {
  return [
    describeEvent(e),
    '',
    `Feasibility score (fixed, computed from the facts): ${f.score}/100`,
    `Score deductions: ${f.penalties.join('; ') || 'none'}`,
    f.leadDays !== undefined ? `Days until the event: ${f.leadDays}` : 'No date given.',
    `Venue: ${f.venue.note}`,
    `Catering: ${f.catering.note}`,
    ...f.equipment.map((x) => `${x.need}: ${x.product ? `${x.product.name}, ${x.available} free, ${x.requested} needed` : 'nothing to rent on Eventory'}`),
    `Budget: ${budgetLine(e, f)}`,
    `Gaps: ${f.gaps.map((g) => `${g.need}: ${g.problem}`).join('; ') || 'none'}`,
  ].join('\n');
}

function verdictFor(score: number): string {
  if (score >= 80) return 'Feasible on Eventory as planned.';
  if (score >= 55) return 'Feasible with some changes.';
  if (score >= 30) return 'Hard to do as planned; several gaps need fixing first.';
  return 'Not feasible as planned.';
}

const feature: Feature = {
  brief: [16],
  name: 'planner-feasibility',
  async handle(body) {
    const event = readEventInput(body);
    if (event.date && event.date < todayIso()) bad('The event date is in the past.');
    const facts = await gatherFacts(event);

    let words: { verdict?: string; challenges?: string[]; nextSteps?: string[] } = {};
    try {
      words = await askJson([
        {
          role: 'system',
          content:
            'You write a short feasibility review for an event planned on Eventory (Jordan). Use only the facts given: do not invent availability, prices or a different score. ' +
            'Challenges: the main risks from the facts, plus things the catalog does not cover that this event type usually needs (staff, permits, decor), at most 5. ' +
            `Next steps: 3 concrete actions in order. ${JSON_ONLY} Shape: {"verdict": string (one sentence that matches the score), "challenges": [string], "nextSteps": [string]}`,
        },
        { role: 'user', content: factsForModel(event, facts) },
      ]);
    } catch {
      // The facts and score stand on their own; fall back to plain wording.
    }

    const names = await companyNames();
    const cards: Card[] = [];
    if (facts.venue.choice) cards.push(serviceCard('venue', facts.venue.choice, names.get(String(facts.venue.choice.companyId))));
    if (facts.catering.choice) cards.push(serviceCard('catering', facts.catering.choice, names.get(String(facts.catering.choice.companyId))));
    for (const x of facts.equipment) {
      if (!x.product || x.available === 0) continue;
      const quantity = Math.min(x.requested, x.available);
      cards.push(productCard(x.product, names.get(String(x.product.companyId)), { quantity, startDate: event.date, endDate: event.date, note: `${quantity} × for: ${x.need}` }));
    }

    const list = (v: unknown, n: number) => (Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, n) : []);
    const challenges = list(words.challenges, 5);
    return {
      score: facts.score,
      verdict: typeof words.verdict === 'string' && words.verdict.trim() ? words.verdict.trim() : verdictFor(facts.score),
      challenges: challenges.length ? challenges : facts.penalties.map((p) => p.replace(/^-\d+: /, '')),
      budget: budgetLine(event, facts),
      gaps: facts.gaps.slice(0, 6),
      nextSteps: list(words.nextSteps, 4),
      checked: facts.equipment
        .filter((x) => x.product)
        .map((x) => ({ product: x.product.name, requested: x.requested, available: x.available, enough: x.available >= x.requested })),
      cards: cards.slice(0, 6),
    };
  },
};

export default feature;
