// Floating "Ask Eventory AI" button on every public page; opens the shopping assistant (brief 6)
// in a side panel. Part of the shared UI (PublicLayout).
import { Component, inject, signal } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { AiApiA } from '../../services/ai-api.a';
import type { AiChatTurn } from '../../services/ai-api';
import { AiActions } from './ai-actions';
import { AiChat } from './ai-chat';
import { CustomerAgentChat } from '../../pages/ai/a/customer-agent/agent-chat';

@Component({
  selector: 'app-ai-launcher',
  imports: [AiChat, CustomerAgentChat],
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    @if (open()) {
      <aside class="ai-panel" role="dialog" aria-modal="false" aria-labelledby="ai-panel-title">
        <header class="ai-panel-head">
          <h2 id="ai-panel-title">Eventory AI</h2>
          <button type="button" class="btn-icon" aria-label="Close the AI assistant" (click)="open.set(false)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </header>
        <div class="ai-tabs" role="tablist" aria-label="Assistant">
          <button type="button" role="tab" [attr.aria-selected]="mode() === 'shop'" (click)="mode.set('shop')">Shopping</button>
          <button type="button" role="tab" [attr.aria-selected]="mode() === 'support'" (click)="mode.set('support')">Support</button>
          <button type="button" role="tab" [attr.aria-selected]="mode() === 'agent'" (click)="mode.set('agent')">Agent</button>
        </div>
        @if (mode() === 'shop') {
          <app-ai-chat
            class="ai-panel-chat"
            label="Shopping assistant"
            intro="Hi! Tell me about your event or what you need, and I'll find it on Eventory."
            placeholder="e.g. 50 chairs for 2026-12-20 to 2026-12-21"
            [starters]="starters"
            [compact]="true"
            [send]="send"
          />
        } @else if (mode() === 'agent') {
          @defer { <app-customer-agent-chat class="ai-panel-chat" [compact]="true" /> } @loading { <p class="body-muted" role="status">Loading the agent…</p> }
        } @else {
          <app-ai-chat
            class="ai-panel-chat"
            label="Customer support"
            intro="Questions about orders, rentals, bookings, delivery or cancelling? Ask me."
            placeholder="e.g. Where is my rental?"
            [starters]="supportStarters"
            [compact]="true"
            [send]="support"
          />
        }
      </aside>
    }
    <button
      type="button"
      class="btn btn-dark ai-fab"
      [attr.aria-expanded]="open()"
      aria-controls="ai-panel-title"
      (click)="open.set(!open())"
    >
      {{ open() ? 'Close AI' : 'Ask Eventory AI' }}
    </button>
  `,
  styles: `
    .ai-fab { position: fixed; inset-inline-end: var(--space-4); inset-block-end: var(--space-4); z-index: 40;
      min-block-size: 48px; padding-inline: var(--space-5); box-shadow: var(--elev-raised); border-radius: var(--radius-pill); }
    .ai-panel { position: fixed; inset-inline-end: var(--space-4); inset-block-end: calc(var(--space-4) + 56px); z-index: 40;
      inline-size: min(420px, calc(100vw / var(--ui-zoom, 1) - 2 * var(--space-4))); block-size: min(640px, calc(100vh / var(--ui-zoom, 1) - 140px));
      display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4);
      background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--elev-raised); }
    .ai-panel-head { display: flex; align-items: center; gap: var(--space-3); }
    .ai-panel-head h2 { margin: 0; margin-inline-end: auto; font-size: var(--text-lg); }
    .ai-panel-head .btn-icon svg { inline-size: 18px; block-size: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
    .ai-panel-chat { flex: 1; min-block-size: 0; }
    .ai-tabs { display: flex; gap: var(--space-6); border-block-end: 1px solid var(--border); }
    .ai-tabs button { position: relative; min-block-size: 44px; padding: 0; border: 0; background: none; color: var(--muted);
      font: inherit; font-size: var(--text-sm); font-weight: 500; cursor: pointer; }
    .ai-tabs button:hover, .ai-tabs button[aria-selected='true'] { color: var(--fg); }
    .ai-tabs button[aria-selected='true'] { font-weight: 600; }
    .ai-tabs button[aria-selected='true']::after { content: ''; position: absolute; inset-inline: 0; inset-block-end: -1px; block-size: 2px; background: var(--fg); }
    .ai-tabs button:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
    @media (max-width: 639px) {
      /* The public layout (styles.css) lifts the panel above the 64px bottom nav; fit the height to what is left. */
      .ai-panel { z-index: 65; inset-inline-start: var(--space-2); inset-inline-end: var(--space-2); inline-size: auto;
        block-size: calc(100dvh - 64px - var(--space-4) - 56px - var(--space-6)); }
      .ai-panel + .ai-fab { display: none; }
    }
  `,
})
export class AiLauncher {
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  protected readonly open = signal(false);
  protected readonly mode = signal<'shop' | 'support' | 'agent'>('shop');
  protected readonly starters = ['Equip a conference for 150 people', 'Cheapest chairs to rent'];
  protected readonly supportStarters = ['Where is my rental?', 'How does early return work?'];
  protected readonly send = (messages: AiChatTurn[]) => this.api.shoppingAssistant(messages);
  protected readonly support = (messages: AiChatTurn[]) =>
    from(this.actions.uid()).pipe(switchMap((uid) => this.api.customerSupport(messages, uid)));
}
