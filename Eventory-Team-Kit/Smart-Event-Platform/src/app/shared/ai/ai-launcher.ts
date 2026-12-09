// Floating "Ask Eventory AI" button on every public page; opens the shopping assistant (brief 6)
// in a side panel. Part of the shared UI (PublicLayout).
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { from, switchMap } from 'rxjs';
import { AiApiA } from '../../services/ai-api.a';
import type { AiChatTurn } from '../../services/ai-api';
import { AiActions } from './ai-actions';
import { AiChat } from './ai-chat';

@Component({
  selector: 'app-ai-launcher',
  imports: [AiChat, RouterLink],
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    @if (open()) {
      <aside class="ai-panel" role="dialog" aria-modal="false" aria-labelledby="ai-panel-title">
        <header class="ai-panel-head">
          <h2 id="ai-panel-title">Eventory AI</h2>
          <a class="btn btn-ghost btn-sm" routerLink="/ai" (click)="open.set(false)">All AI tools</a>
          <button type="button" class="btn btn-ghost btn-sm" aria-label="Close the AI assistant" (click)="open.set(false)">✕</button>
        </header>
        <div class="ai-tabs" role="tablist" aria-label="Assistant">
          <button type="button" role="tab" class="btn btn-secondary btn-sm" [attr.aria-selected]="mode() === 'shop'" (click)="mode.set('shop')">Shopping</button>
          <button type="button" role="tab" class="btn btn-secondary btn-sm" [attr.aria-selected]="mode() === 'support'" (click)="mode.set('support')">Support</button>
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
      class="btn btn-primary ai-fab"
      [attr.aria-expanded]="open()"
      aria-controls="ai-panel-title"
      (click)="open.set(!open())"
    >
      {{ open() ? 'Close AI' : 'Ask Eventory AI' }}
    </button>
  `,
  styles: `
    .ai-fab { position: fixed; inset-inline-end: var(--space-4); inset-block-end: var(--space-4); z-index: 40;
      box-shadow: var(--elev-raised); border-radius: var(--radius-pill); }
    .ai-panel { position: fixed; inset-inline-end: var(--space-4); inset-block-end: calc(var(--space-4) + 56px); z-index: 40;
      inline-size: min(420px, calc(100vw - 2 * var(--space-4))); block-size: min(640px, calc(100vh - 140px));
      display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4);
      background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--elev-raised); }
    .ai-panel-head { display: flex; align-items: center; gap: var(--space-2); }
    .ai-panel-head h2 { margin: 0; margin-inline-end: auto; font-size: var(--text-lg); }
    .ai-panel-chat { flex: 1; min-block-size: 0; }
    .ai-tabs { display: flex; gap: var(--space-2); }
    .ai-tabs button[aria-selected='true'] { background: var(--accent); color: var(--accent-on); border-color: var(--accent); }
  `,
})
export class AiLauncher {
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  protected readonly open = signal(false);
  protected readonly mode = signal<'shop' | 'support'>('shop');
  protected readonly starters = ['Equip a conference for 150 people', 'Cheapest chairs to rent'];
  protected readonly supportStarters = ['Where is my rental?', 'How does early return work?'];
  protected readonly send = (messages: AiChatTurn[]) => this.api.shoppingAssistant(messages);
  protected readonly support = (messages: AiChatTurn[]) =>
    from(this.actions.uid()).pipe(switchMap((uid) => this.api.customerSupport(messages, uid)));
}
