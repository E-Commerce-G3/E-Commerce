// Page 30 · Shopping Cart · brief features 3 (AI Equipment Recommendation) and 6 (AI Shopping
// Assistant), inline. The same assistant as /ai/shopping-assistant, told what is already in the
// cart so it suggests what is missing. "Add to cart" on a card goes through AiActions, which
// fires `cartChanged`; this panel re-emits it as (added) so the cart reloads.
import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AiApiA } from '../../../services/ai-api.a';
import type { AiChatTurn } from '../../../services/ai-api';
import { AiActions } from '../../../shared/ai/ai-actions';
import { AiChat } from '../../../shared/ai/ai-chat';
import { UiIcon } from '../../../shared/ui';

/** One cart line as the assistant should read it. */
export interface CartAiLine {
  name: string;
  quantity: number;
  /** "rent 2026-12-20 to 2026-12-22", or "buy". */
  mode: string;
}

const EMPTY_STARTERS = [
  'Equip a conference for 150 people',
  'Sound and lighting for a small wedding under 300 JOD',
  'I need 40 chairs and 5 tables from 2026-12-20 to 2026-12-22',
];

@Component({
  selector: 'app-cart-ai-panel',
  imports: [AiChat, RouterLink, UiIcon],
  template: `
    <section class="cart-ai" aria-labelledby="cart-ai-title">
      <div class="cart-ai-head">
        <span class="cart-ai-icon" aria-hidden="true"><ui-icon name="sparkles" [size]="20" /></span>
        <div class="cart-ai-copy">
          <h2 id="cart-ai-title">{{ lines().length ? 'Missing anything for your event?' : 'Not sure what you need?' }}</h2>
          <p class="muted">
            {{ lines().length
              ? 'Eventory AI looks at your cart and suggests what usually goes with it, with real prices and stock.'
              : 'Describe your event and Eventory AI finds real equipment you can add here.' }}
          </p>
        </div>
        <button
          type="button"
          class="btn btn-sm"
          [class.btn-dark]="!open()"
          [class.btn-ghost]="open()"
          [attr.aria-expanded]="open()"
          aria-controls="cart-ai-body"
          (click)="open.set(!open())"
        >
          {{ open() ? 'Hide' : 'Get suggestions' }}
        </button>
      </div>

      @if (open()) {
        <div id="cart-ai-body" class="cart-ai-body">
          @if (guest()) {
            <p class="body-meta cart-ai-note">
              You're not logged in: what you add stays in this browser until you <a routerLink="/login" [queryParams]="{ returnUrl: '/cart' }">log in</a>.
            </p>
          }
          <app-ai-chat
            class="cart-ai-chat"
            label="Cart suggestions"
            [intro]="lines().length ? 'Pick a question or ask your own. I already know what is in your cart.' : 'Describe your event (type, guests, dates, budget) or the items you need.'"
            placeholder="e.g. What else do I need for 120 guests on 2026-12-20?"
            [starters]="starters()"
            [compact]="true"
            [send]="send"
          />
          <p class="body-meta cart-ai-foot">AI suggestions can be wrong. Check the price and stock on each card before you add it. <a routerLink="/ai/shopping-assistant">Open the full assistant</a></p>
        </div>
      }
    </section>
  `,
  styleUrl: './cart-ai-panel.css',
})
export class CartAiPanel {
  private readonly api = inject(AiApiA);

  /** What is in the cart now (purchases and rentals). */
  readonly lines = input<CartAiLine[]>([]);
  /** Signed-out shopper: adding from a card needs a customer login. */
  readonly guest = input(false);
  /** An AI card added an item to the cart. */
  readonly added = output<void>();

  protected readonly open = signal(false);

  protected readonly starters = computed(() => {
    const lines = this.lines();
    if (!lines.length) return EMPTY_STARTERS;
    const names = lines.slice(0, 3).map((l) => `${l.quantity} ${l.name}`).join(', ');
    return [
      `What else do I need with ${names}?`,
      'Suggest add-ons for my cart under 200 JOD',
      `Is my cart enough for an event of 100 guests?`,
    ];
  });

  /** The cart goes with the first message only, so each reply knows it without repeating it. */
  protected readonly send = (messages: AiChatTurn[]) => {
    const context = this.cartContext();
    const turns = context && messages.length
      ? [{ ...messages[0], content: `${context}\n\n${messages[0].content}` }, ...messages.slice(1)]
      : messages;
    return this.api.shoppingAssistant(turns);
  };

  constructor() {
    inject(AiActions).cartChanged.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.added.emit());
  }

  private cartContext(): string {
    const lines = this.lines();
    if (!lines.length) return '';
    const list = lines.slice(0, 20).map((l) => `- ${l.quantity} x ${l.name} (${l.mode})`).join('\n');
    return `My cart already has:\n${list}\nDon't suggest these again; suggest what is missing.`;
  }
}
