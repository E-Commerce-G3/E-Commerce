import { UiPageHeader } from '../../../../shared/ui';
// Brief 3 (AI Equipment Recommendation) + 6 (AI Shopping Assistant). Agent A.
// Full-page chat; the same assistant also opens from the floating button on every public page.
import { Component, inject } from '@angular/core';
import { AiApiA } from '../../../../services/ai-api.a';
import type { AiChatTurn } from '../../../../services/ai-api';
import { AiChat } from '../../../../shared/ai/ai-chat';

export const SHOPPING_STARTERS = [
  'Equip a conference for 150 people',
  'I need 40 chairs and 5 tables from 2026-12-20 to 2026-12-22',
  'Sound and lighting for a small wedding under 300 JOD',
];

@Component({
  selector: 'app-shopping-assistant-page',
  imports: [AiChat, UiPageHeader],
  template: `
    <div class="page stack-6">
      <ui-page-header title="Shopping assistant" description="Tell me about your event. I'll find real equipment, check stock for your dates and add it to your cart.">
        <span headerMeta class="eyebrow">AI · Brief features 3 and 6</span>
      </ui-page-header>
      <app-ai-chat
        class="chat"
        label="Shopping assistant"
        intro="Describe your event (type, guests, dates, budget) or the items you need."
        placeholder="e.g. A conference for 150 people on 2026-12-20, renting chairs, tables and a screen"
        [starters]="starters"
        [send]="send"
      />
    </div>
  `,
  styles: `
    .page { max-inline-size: 960px; margin-inline: auto; }
    .chat { block-size: min(70vh, 760px); }
    h1, p { margin: 0; }
  `,
})
export class ShoppingAssistantPage {
  private readonly api = inject(AiApiA);
  protected readonly starters = SHOPPING_STARTERS;
  protected readonly send = (messages: AiChatTurn[]) => this.api.shoppingAssistant(messages);
}
