// Agent A's AI feature calls (brief 1, 3–8, 13, 14, 16, 17, 20, 21, 25–28, 30). Agent B: don't edit.
import { Injectable, inject } from '@angular/core';
import { AiApi, type AiChatReply, type AiChatTurn } from './ai-api';

@Injectable({ providedIn: 'root' })
export class AiApiA {
  private readonly ai = inject(AiApi);

  /** Brief 3 + 6: shopping assistant chat. */
  shoppingAssistant(messages: AiChatTurn[]) {
    return this.ai.call<AiChatReply>('shopping-assistant', { messages });
  }
}
