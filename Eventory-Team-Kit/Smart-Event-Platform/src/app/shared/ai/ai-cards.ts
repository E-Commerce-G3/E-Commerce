// Shows AI result cards (products, services, venues...) with their actions. Shared by both agents.
import { Component, inject, input, signal } from '@angular/core';
import type { AiCard, AiCardAction } from '../../services/ai-api';
import { AiActions } from './ai-actions';
import { MoneyPipe } from '../i18n/locale';

@Component({
  selector: 'app-ai-cards',
  imports: [MoneyPipe],
  template: `
    @if (cards().length) {
      <ul class="ai-cards" [class.compact]="compact()">
        @for (card of cards(); track card.kind + card.id) {
          <li class="ai-card">
            @if (card.image) {
              <img [src]="card.image" [alt]="card.title" loading="lazy" />
            }
            <div class="ai-card-body stack-2">
              <p class="ai-card-title">{{ card.title }}</p>
              @if (card.subtitle) {
                <p class="body-meta">{{ card.subtitle }}</p>
              }
              @if (card.price) {
                <p class="ai-card-price">{{ card.price | money }}</p>
              }
              @if (card.badges?.length) {
                <p class="ai-card-badges">
                  @for (badge of card.badges; track badge) {
                    <span class="badge badge-muted">{{ badge }}</span>
                  }
                </p>
              }
              @for (line of card.details ?? []; track $index) {
                <p class="body-muted">{{ line }}</p>
              }
              @if (card.actions.length) {
                <div class="ai-card-actions">
                  @for (action of card.actions; track action.label; let first = $first) {
                    <button
                      type="button"
                      class="btn btn-sm"
                      [class.btn-dark]="action.type !== 'open'"
                      [class.btn-outline]="action.type === 'open'"
                      [disabled]="busy() === card.id + action.label"
                      (click)="run(card, action)"
                    >
                      {{ busy() === card.id + action.label ? 'Working…' : action.label }}
                    </button>
                  }
                </div>
              }
              @if (notes()[card.id]) {
                <p class="body-meta" role="status">{{ notes()[card.id] }}</p>
              }
            </div>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .ai-cards { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-6) var(--space-4);
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); }
    .ai-cards.compact { grid-template-columns: 1fr; gap: var(--space-3); }
    .ai-card { display: flex; flex-direction: column; gap: var(--space-3); min-inline-size: 0; }
    .ai-cards.compact .ai-card { flex-direction: row; align-items: flex-start; }
    .ai-card img { inline-size: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--radius-lg); background: var(--surface); }
    .ai-cards.compact .ai-card img { inline-size: 88px; aspect-ratio: 1; flex: none; border-radius: var(--radius-md); }
    .ai-card-body { min-inline-size: 0; }
    .ai-card-title { font-weight: 600; margin: 0; }
    .ai-card-price { font-weight: 600; margin: 0; }
    .ai-card-badges { display: flex; flex-wrap: wrap; gap: var(--space-1); margin: 0; }
    .ai-card-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    p { margin: 0; }
  `,
})
export class AiCards {
  private readonly actions = inject(AiActions);
  readonly cards = input<AiCard[]>([]);
  /** One column with small images (for the chat panel). */
  readonly compact = input(false);
  protected readonly busy = signal('');
  protected readonly notes = signal<Record<string, string>>({});

  protected async run(card: AiCard, action: AiCardAction): Promise<void> {
    this.busy.set(card.id + action.label);
    try {
      const note = await this.actions.run(action);
      this.notes.update((n) => ({ ...n, [card.id]: note }));
    } finally {
      this.busy.set('');
    }
  }
}
