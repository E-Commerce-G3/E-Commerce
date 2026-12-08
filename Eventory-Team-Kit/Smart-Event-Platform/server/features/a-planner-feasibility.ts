// Brief 16: AI Event Feasibility Analyzer. Agent A.
// Checks the plan against real stock, services and venues on Eventory, then scores feasibility
// and lists challenges, budget limits and resource gaps before the customer books.
import type { Feature } from '../core/feature.ts';
import { describeEvent, readEventInput } from '../core/event-context.ts';
import { askJson, parseJson, runAgent } from '../core/llm.ts';
import { cardsFromToolResults, todayIso, tools } from '../core/tools.ts';
import { catalogOverview, JSON_ONLY } from './a-planner-common.ts';

interface Report {
  score: number;
  verdict: string;
  challenges: string[];
  budget: string;
  gaps: { need: string; problem: string; suggestion: string }[];
  nextSteps: string[];
}

const feature: Feature = {
  brief: [16],
  name: 'planner-feasibility',
  async handle(body) {
    const event = readEventInput(body);
    const result = await runAgent(
      [
        {
          role: 'system',
          content:
            `You check whether an event is feasible on Eventory (Jordan) before the customer books. Today is ${todayIso()}. ` +
            'First list what the event needs (seating, tables, venue, catering, sound, screens, staff), then use the tools to check the real catalog: search the key items, and if the event has a date, check rental availability for the main ones. ' +
            'Then judge: is the budget enough at catalog prices, is the stock enough on the date, are there venues and catering for this size, is the lead time enough. ' +
            `When you are done, answer with ${JSON_ONLY} Shape: {"score": integer 0-100, "verdict": string (one sentence), "challenges": [string], "budget": string (one or two sentences with numbers), "gaps": [{"need": string, "problem": string, "suggestion": string}], "nextSteps": [string] (3)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\n\n${await catalogOverview()}` },
      ],
      [tools.searchProducts, tools.checkAvailability, tools.searchServices],
      { maxSteps: 6 },
    );
    let report: Report;
    try {
      report = parseJson<Report>(result.text);
    } catch {
      // The agent sometimes answers in prose; turn its findings into the JSON shape.
      report = await askJson<Report>([
        { role: 'system', content: `Turn these feasibility findings into ${JSON_ONLY} Shape: {"score": integer 0-100, "verdict": string, "challenges": [string], "budget": string, "gaps": [{"need": string, "problem": string, "suggestion": string}], "nextSteps": [string]}` },
        { role: 'user', content: `${describeEvent(event)}

Findings:
${result.text || '(none)'}

Tool results:
${JSON.stringify(result.toolResults.map((r) => ({ tool: r.name, args: r.args, result: r.result }))).slice(0, 8000)}` },
      ]);
    }
    const checked = result.toolResults
      .filter((r) => r.name === 'check_rental_availability' && !(r.result as any)?.error)
      .map((r) => r.result as any)
      .map((r) => ({ product: r.product, requested: r.requested, available: r.available, enough: r.enough }));
    return {
      score: Math.max(0, Math.min(100, Math.round(Number(report.score) || 0))),
      verdict: report.verdict ?? '',
      challenges: (report.challenges ?? []).slice(0, 6),
      budget: report.budget ?? '',
      gaps: (report.gaps ?? []).slice(0, 6),
      nextSteps: (report.nextSteps ?? []).slice(0, 4),
      checked,
      cards: (await cardsFromToolResults(result.toolResults, { startDate: event.date, endDate: event.date })).slice(0, 6),
    };
  },
};

export default feature;
