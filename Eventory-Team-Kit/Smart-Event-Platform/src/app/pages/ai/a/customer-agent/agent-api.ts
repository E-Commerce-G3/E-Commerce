// AI customer agent (Agent B): the call to POST /api/ai/customer-agent and its reply types.
import { Injectable, inject } from '@angular/core';
import { AiApi, type AiChatTurn } from '../../../../services/ai-api';
import type { AgentPlan, AgentProposal, BookingKind } from './agent-rules';

export interface AgentCard {
  kind: 'product' | BookingKind | 'booking';
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  price?: string;
  badges?: string[];
  link: string;
}

export interface AgentReply {
  reply: string;
  plan: AgentPlan | null;
  proposal: AgentProposal | null;
  cards: AgentCard[];
  suggestions: string[];
}

@Injectable({ providedIn: 'root' })
export class CustomerAgentApi {
  private readonly ai = inject(AiApi);

  /** One turn: the conversation, the plan so far (re-checked by the server) and whose records to read. */
  ask(messages: AiChatTurn[], plan: AgentPlan | null, customerId: string | null) {
    return this.ai.call<AgentReply>('customer-agent', { messages, plan, customerId: customerId ?? '' });
  }
}
