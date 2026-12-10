// Reusable AI chat panel: a conversation, result cards and suggested follow-ups.
// Give it a `send` function (one of the AiApiA / AiApiB chat methods) and an intro.
import { Component, ElementRef, afterNextRender, inject, input, signal, viewChild, Injector } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, type Observable } from 'rxjs';
import { AiError, type AiCard, type AiChatReply, type AiChatTurn } from '../../services/ai-api';
import { AiCards } from './ai-cards';

interface Bubble extends AiChatTurn {
  cards?: AiCard[];
}

@Component({
  selector: 'app-ai-chat',
  imports: [FormsModule, AiCards],
  template: `
    <section class="ai-chat" [attr.aria-label]="label()">
      <div class="ai-log" #log aria-live="polite">
        @if (!bubbles().length) {
          <div class="ai-intro stack-3">
            <p class="body-muted">{{ intro() }}</p>
            @if (starters().length) {
              <div class="ai-chips">
                @for (s of starters(); track s) {
                  <button type="button" class="chip" (click)="ask(s)">{{ s }}</button>
                }
              </div>
            }
          </div>
        }
        @for (b of bubbles(); track $index) {
          <div class="ai-bubble" [class.user]="b.role === 'user'">
            <p>{{ b.content }}</p>
          </div>
          @if (b.cards?.length) {
            <app-ai-cards [cards]="b.cards!" [compact]="compact()" />
          }
        }
        @if (busy()) {
          <div class="ai-bubble thinking" role="status"><span class="spinner" aria-hidden="true"></span> Thinking… this can take up to 30 seconds.</div>
        }
        @if (error()) {
          <p class="alert alert-danger" role="alert">{{ error() }}</p>
        }
        @if (suggestions().length && !busy()) {
          <div class="ai-chips">
            @for (s of suggestions(); track s) {
              <button type="button" class="chip" (click)="ask(s)">{{ s }}</button>
            }
          </div>
        }
      </div>
      <form class="ai-input" (submit)="submit($event)">
        <label class="sr-only" for="ai-chat-input-{{ uid }}">Message</label>
        <textarea
          id="ai-chat-input-{{ uid }}"
          rows="2"
          maxlength="2000"
          [placeholder]="placeholder()"
          [(ngModel)]="draft"
          name="draft"
          (keydown.enter)="enter($event)"
          [attr.aria-invalid]="inputError() ? 'true' : null"
        ></textarea>
        <button type="submit" class="btn btn-primary" [disabled]="busy()">Send</button>
      </form>
      @if (inputError()) {
        <p class="field-error" role="alert">{{ inputError() }}</p>
      }
    </section>
  `,
  styles: `
    :host { display: block; min-block-size: 0; }
    .ai-chat { display: flex; flex-direction: column; gap: var(--space-3); block-size: 100%; min-block-size: 0; }
    .ai-log { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-3); min-block-size: 0; }
    .ai-bubble { max-inline-size: 88%; padding: var(--space-3) var(--space-4); border-radius: var(--radius-lg);
      border-end-start-radius: 4px; background: var(--surface); line-height: 1.5; white-space: pre-line; align-self: flex-start; }
    .ai-bubble.user { align-self: flex-end; border-end-start-radius: var(--radius-lg); border-end-end-radius: 4px; background: var(--fg); color: var(--bg); }
    .ai-bubble.thinking { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--muted); }
    .ai-bubble p { margin: 0; }
    .ai-chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .ai-chips .chip { max-inline-size: 100%; white-space: normal; text-align: start; }
    .ai-input { display: flex; gap: var(--space-2); align-items: flex-end; }
    .ai-input textarea { flex: 1; resize: vertical; min-block-size: 48px; padding: var(--space-3) var(--space-4);
      font: inherit; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg); color: var(--fg); }
    .ai-input textarea:hover { border-color: var(--meta); }
    .ai-input textarea:focus-visible { outline: none; border-color: var(--fg); box-shadow: 0 0 0 1px var(--fg); }
    .ai-input textarea[aria-invalid='true'] { border-color: var(--danger); }
  `,
})
export class AiChat {
  private static count = 0;
  protected readonly uid = ++AiChat.count;
  private readonly injector = inject(Injector);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  readonly send = input.required<(messages: AiChatTurn[]) => Observable<AiChatReply>>();
  readonly intro = input('Ask me anything.');
  readonly label = input('AI assistant');
  readonly placeholder = input('Type your message');
  readonly starters = input<string[]>([]);
  readonly compact = input(false);

  protected draft = '';
  protected readonly bubbles = signal<Bubble[]>([]);
  protected readonly suggestions = signal<string[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly inputError = signal('');

  protected enter(event: Event): void {
    const e = event as KeyboardEvent;
    if (!e.shiftKey) {
      e.preventDefault();
      this.ask(this.draft);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.ask(this.draft);
  }

  async ask(text: string): Promise<void> {
    const message = text.trim();
    if (this.busy()) return;
    if (!message) {
      this.inputError.set('Type a message first.');
      return;
    }
    this.inputError.set('');
    this.error.set('');
    this.draft = '';
    this.suggestions.set([]);
    this.bubbles.update((b) => [...b, { role: 'user', content: message }]);
    this.busy.set(true);
    this.scroll();
    try {
      const history = this.bubbles().map(({ role, content }) => ({ role, content }));
      const reply = await firstValueFrom(this.send()(history));
      this.bubbles.update((b) => [...b, { role: 'assistant', content: reply.reply, cards: reply.cards }]);
      this.suggestions.set(reply.suggestions ?? []);
    } catch (error) {
      this.error.set(error instanceof AiError ? error.message : 'The AI request failed. Try again.');
    } finally {
      this.busy.set(false);
      this.scroll();
    }
  }

  private scroll(): void {
    afterNextRender(() => this.log()?.nativeElement.scrollTo({ top: 1e9, behavior: 'smooth' }), { injector: this.injector });
  }
}
