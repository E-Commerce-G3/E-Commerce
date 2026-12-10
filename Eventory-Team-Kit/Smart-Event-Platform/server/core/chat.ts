// Shared helper for chat-style agents: validates the conversation, runs the agent, turns what it
// looked at into UI cards and pulls out the items it recommends.
import { bad } from './feature.ts';
import { runAgent, type ChatMessage, type ToolDefinition } from './llm.ts';
import { cardsFromToolResults, todayIso, type Card } from './tools.ts';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatReply {
  reply: string;
  cards: Card[];
  /** Short follow-up prompts the UI can offer as buttons. */
  suggestions: string[];
}

export function readConversation(body: any): ChatTurn[] {
  const raw = Array.isArray(body?.messages) ? body.messages : [];
  const turns = raw
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 4000) }))
    .slice(-12) as ChatTurn[];
  if (!turns.length || turns[turns.length - 1].role !== 'user' || !turns[turns.length - 1].content.trim()) {
    bad('Type a message first.');
  }
  return turns;
}

const OUTPUT_RULES = `
Formatting rules:
- Reply in English, in plain text (no markdown tables, no headings). Keep it short: at most 8 lines.
- Prices are in JOD. Only mention products, services and prices that the tools returned. Never invent items, ids or prices.
- If nothing matches, say so plainly and suggest what the customer could search for instead.
- On the very last line write the ids of the catalog items you recommend, best first, exactly like:
PICKS: ["id1","id2"]
- Then one more line with up to 3 short follow-up questions the customer might ask next, like:
NEXT: ["Check availability for 20–22 Dec","Show cheaper chairs"]`;

export async function runChatAgent(
  system: string,
  turns: ChatTurn[],
  tools: ToolDefinition[],
  extra: { maxSteps?: number; linkTitles?: Record<string, string> } = {},
): Promise<ChatReply> {
  const messages: ChatMessage[] = [
    { role: 'system', content: `${system}\nToday is ${todayIso()}.\n${OUTPUT_RULES}` },
    ...turns.map((t) => ({ role: t.role, content: t.content }) as ChatMessage),
  ];
  const result = await runAgent(messages, tools, { maxSteps: extra.maxSteps ?? 6 });
  let text = result.text;
  const picks = readTagged(text, 'PICKS');
  const next = readTagged(text, 'NEXT');
  const go = readTagged(text, 'GO').filter((link) => /^\/[a-z0-9/_-]*$/i.test(link));
  // Models sometimes bold the tags (**PICKS:**); accept and strip those too.
  text = text.replace(/^\s*[*_]*(PICKS|NEXT|GO)[*_]*:.*$/gim, '').trim();

  const availability = result.toolResults.filter((r) => r.name === 'check_rental_availability').map((r) => r.args);
  const rentCtx = availability[availability.length - 1];
  const cards = await cardsFromToolResults(result.toolResults, {
    preferIds: picks,
    quantity: rentCtx?.quantity,
    startDate: rentCtx?.start_date,
    endDate: rentCtx?.end_date,
  });
  // Show the recommended items first; keep the rest only if the model recommended nothing.
  const picked = picks.length ? cards.filter((c) => picks.includes(c.id)) : cards;
  const linkCards: Card[] = go.slice(0, 3).map((link) => ({
    kind: 'info',
    id: `go${link}`,
    title: extra.linkTitles?.[link] ?? `Open ${link}`,
    actions: [{ type: 'open', label: 'Go to page', link }],
  }));
  return {
    reply: text || 'I could not find an answer this time. Try rephrasing your request.',
    cards: [...linkCards, ...picked].slice(0, 8),
    suggestions: next.slice(0, 3),
  };
}

function readTagged(text: string, tag: string): string[] {
  const line = new RegExp(`^\\s*[*_]*${tag}[*_]*:[*_]*\\s*(\\[.*\\])\\s*$`, 'im').exec(text);
  if (!line) return [];
  try {
    const value = JSON.parse(line[1]);
    return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}
