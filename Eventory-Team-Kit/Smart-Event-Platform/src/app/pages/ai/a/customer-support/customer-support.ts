import { UiPageHeader } from '../../../../shared/ui';
// Brief 14: AI Customer Support. Agent A.
import { Component, inject, signal } from '@angular/core';
import type { AiChatTurn } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { AiChat } from '../../../../shared/ai/ai-chat';
import { switchMap, from } from 'rxjs';

export const SUPPORT_STARTERS = ['Where is my rental?', 'How does early return work?', 'How do I cancel an order?'];

@Component({
  selector: 'app-customer-support',
  imports: [AiChat, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Customer support" description="Questions about buying, renting, bookings, cancellation, delivery or your orders? Ask here.">
        <span headerMeta class="eyebrow">AI · Brief feature 14</span>
      </ui-page-header>
      @if (!signedIn()) {<p class="body-meta">Log in to ask about your own orders, rentals and bookings.</p>}
      <app-ai-chat
        class="chat"
        label="Customer support"
        intro="Hi! How can I help?"
        placeholder="e.g. When will my chairs be delivered?"
        [starters]="starters"
        [send]="send"
      />
    </div>
  `,
  styles: `.chat { display: block; block-size: min(70vh, 720px); }`,
})
export class CustomerSupportPage {
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  protected readonly starters = SUPPORT_STARTERS;
  protected readonly signedIn = signal(true);

  constructor() {
    void this.actions.uid().then((uid) => this.signedIn.set(!!uid));
  }

  protected readonly send = (messages: AiChatTurn[]) =>
    from(this.actions.uid()).pipe(switchMap((uid) => this.api.customerSupport(messages, uid)));
}
