// Shared model helpers: NVIDIA's OpenAI-compatible chat API, retries, backup model and the tool loop.
import { requireKey } from './env.ts';

const BASE_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

/** Models tested on 2026-12-09 (see docs/ai-features-status.md). */
export const MODELS = {
  agent: 'nvidia/nemotron-3-ultra-550b-a55b',
  agentBackup: 'stepfun-ai/step-5-preview',
  vision: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
  fast: 'nvidia/nemotron-3.5-lightning-30b-a3b',
} as const;

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export type ChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string | ContentPart[] }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface ToolDefinition<A = any> {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  run: (args: A) => Promise<unknown>;
}

export interface ChatOptions {
  model?: string;
  /** Used when the main model is overloaded or fails. */
  backupModel?: string | null;
  maxTokens?: number;
  temperature?: number;
  tools?: ToolDefinition[];
  /** Ask the model for a JSON object. */
  json?: boolean;
}

export class AiServiceError extends Error {
  readonly status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

interface ChatChoice {
  message: { content: string | null; tool_calls?: ToolCall[] };
  finish_reason?: string;
}

async function postOnce(body: object, timeoutMs: number): Promise<{ status: number; data: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(BASE_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${requireKey()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text.slice(0, 300) };
    }
    return { status: response.status, data };
  } catch (error) {
    return { status: 599, data: { message: (error as Error).name === 'AbortError' ? 'timeout' : String(error) } };
  } finally {
    clearTimeout(timer);
  }
}

/** One chat completion. Retries once on overload, then tries the backup model. */
export async function complete(messages: ChatMessage[], options: ChatOptions = {}): Promise<ChatChoice> {
  const model = options.model ?? MODELS.agent;
  const backup = options.backupModel === undefined ? (model === MODELS.agent ? MODELS.agentBackup : null) : options.backupModel;
  const attempts = [model, model, ...(backup ? [backup] : [])];
  let lastError = 'unknown error';
  for (const candidate of attempts) {
    const body: Record<string, unknown> = {
      model: candidate,
      messages,
      max_tokens: Math.max(options.maxTokens ?? 3000, 2000),
      temperature: options.temperature ?? 0.3,
    };
    if (options.tools?.length) {
      body['tools'] = options.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
    }
    if (options.json) body['response_format'] = { type: 'json_object' };
    const { status, data } = await postOnce(body, 90_000);
    if (status === 200 && data?.choices?.[0]) return data.choices[0] as ChatChoice;
    lastError = `${candidate}: HTTP ${status} ${String(data?.message ?? data?.error?.message ?? '').slice(0, 160)}`;
    console.warn('[ai] model call failed:', lastError);
    // A bad request won't get better on retry with the same model.
    if (status === 400 || status === 422) {
      if (options.json && body['response_format']) {
        options = { ...options, json: false };
        continue;
      }
      break;
    }
  }
  throw new AiServiceError(`The AI service is busy or unavailable. Try again in a moment. (${lastError})`, 503);
}

/** Plain text answer. */
export async function ask(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  const choice = await complete(messages, options);
  return (choice.message.content ?? '').trim();
}

/** Asks for JSON and parses it, tolerating code fences and text around the object. */
export async function askJson<T>(messages: ChatMessage[], options: ChatOptions = {}): Promise<T> {
  // One retry: thinking models sometimes spend the whole answer on reasoning or add stray text.
  for (let attempt = 0; attempt < 2; attempt++) {
    const choice = await complete(messages, { ...options, json: true, maxTokens: Math.max(options.maxTokens ?? 0, attempt ? 8000 : 4000) });
    const text = (choice.message.content ?? '').trim();
    try {
      return parseJson<T>(text);
    } catch (error) {
      console.warn(`[ai] unreadable JSON (attempt ${attempt + 1}, finish ${choice.finish_reason}): ${text.slice(0, 200).replace(/\s+/g, ' ')}`);
      if (attempt === 1) throw error;
    }
  }
  throw new AiServiceError('The AI answer could not be read. Try again.', 502);
}

export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        /* fall through */
      }
    }
    throw new AiServiceError('The AI answer could not be read. Try again.', 502);
  }
}

export interface AgentResult {
  text: string;
  /** Every tool call the agent made, with its result, in order. */
  toolResults: { name: string; args: any; result: unknown }[];
}

/** Runs a tool-calling loop until the model answers without calling tools. */
export async function runAgent(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  options: ChatOptions & { maxSteps?: number } = {},
): Promise<AgentResult> {
  const history = [...messages];
  const toolResults: AgentResult['toolResults'] = [];
  const byName = new Map(tools.map((t) => [t.name, t]));
  const maxSteps = options.maxSteps ?? 6;
  for (let step = 0; step < maxSteps; step++) {
    const lastStep = step === maxSteps - 1;
    const choice = await complete(history, { ...options, tools: lastStep ? undefined : tools });
    const calls = choice.message.tool_calls ?? [];
    if (!calls.length) {
      return { text: (choice.message.content ?? '').trim(), toolResults };
    }
    history.push({ role: 'assistant', content: choice.message.content ?? null, tool_calls: calls });
    const results = await Promise.all(
      calls.map(async (call) => {
        const tool = byName.get(call.function.name);
        let args: any = {};
        try {
          args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
        } catch {
          args = {};
        }
        let result: unknown;
        try {
          result = tool ? await tool.run(args) : { error: `Unknown tool ${call.function.name}` };
        } catch (error) {
          result = { error: (error as Error).message };
        }
        toolResults.push({ name: call.function.name, args, result });
        return { call, result };
      }),
    );
    for (const { call, result } of results) {
      history.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result).slice(0, 12_000) });
    }
  }
  return { text: '', toolResults };
}
