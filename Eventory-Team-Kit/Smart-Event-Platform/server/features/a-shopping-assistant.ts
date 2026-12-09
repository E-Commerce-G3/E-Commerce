// Brief 6 (AI Shopping Assistant) and 3 (AI Equipment Recommendation). Owner: Agent A.
// The customer describes a need in plain English; the agent searches the real catalog,
// checks rental availability and answers with cards that open, rent or add to cart.
import { readConversation, runChatAgent } from '../core/chat.ts';
import type { Feature } from '../core/feature.ts';
import { tools } from '../core/tools.ts';

const SYSTEM = `You are Eventory's shopping assistant. Eventory is a Jordanian marketplace where companies sell and rent event equipment and offer services, venues and catering.
Your job:
1. Understand what the customer needs (event type, number of guests, dates, budget, buy or rent).
2. When they describe an event rather than items (e.g. "a conference for 150 people"), first work out the equipment list with sensible quantities (chairs, tables, screen, sound, stage, lighting, photography), then search for each item.
3. Always search with the tools before recommending. Search with short English keywords, one item type per search.
4. When the customer gives rental dates, check availability for the items you recommend.
5. Recommend concrete catalog items with quantities and the total cost when you can calculate it. Mention when stock is not enough and suggest splitting across companies or alternatives.`;

const feature: Feature = {
  brief: [3, 6],
  name: 'shopping-assistant',
  async handle(body) {
    const turns = readConversation(body);
    return runChatAgent(SYSTEM, turns, [tools.searchProducts, tools.checkAvailability, tools.searchServices]);
  },
};

export default feature;
