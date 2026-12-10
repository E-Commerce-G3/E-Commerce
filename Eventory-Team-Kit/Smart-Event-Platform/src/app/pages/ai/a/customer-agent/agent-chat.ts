// AI customer agent (Agent B): the conversation, the item cards and the confirmation card.
// Used full-page (/ai/agent) and, compact, in the floating Eventory AI panel. The plan and the
// conversation stay in sessionStorage, so a customer sent to Login comes back to the same chat.
import { Component, ElementRef, Injector, afterNextRender, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError } from '../../../../services/ai-api';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { UiPhoto } from '../../../../shared/ui';
import { CustomerAgentApi, type AgentCard } from './agent-api';
import { CustomerAgentExecutor, type AgentOutcome } from './agent-executor';
import { historyText, jod, type AgentPlan, type AgentProposal } from './agent-rules';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  cards?: AgentCard[];
  proposal?: AgentProposal;
  /** What happened to the proposal: confirmed, dismissed or replaced by a newer one. */
  state?: 'open' | 'running' | 'done' | 'dismissed' | 'replaced';
  outcome?: AgentOutcome;
}

const STORE = 'eventory.ai-agent';
export const AGENT_STARTERS = [
  'Book a photographer for my wedding on 19 Jan for 150 guests',
  'Rent 100 white chairs from 12 to 14 Feb',
  'Add 2 glass drink dispensers to my cart',
  'Create an event for my graduation party',
];

@Component({
  selector: 'app-customer-agent-chat',
  imports: [FormsModule, RouterLink, UiPhoto],
  template: `
    <section class="agent" [class.compact]="compact()" aria-label="Eventory agent">
      <div class="agent-log" #log aria-live="polite">
        @if (!turns().length) {
          <div class="agent-intro stack-3">
            <p class="body-muted">Tell me what to do: book, rent, add to your cart, create an event or cancel a booking. I'll ask for anything missing and show you the details. Nothing is saved until you press Confirm.</p>
            <div class="chips">
              @for (s of starters(); track s) {
                <button type="button" class="chip" (click)="ask(s)">{{ s }}</button>
              }
            </div>
          </div>
        }
        @for (t of turns(); track $index; let i = $index) {
          <div class="bubble" [class.user]="t.role === 'user'">
            @for (b of blocks(t.content); track $index) {
              @if (b.items) {
                <ul>@for (item of b.items; track $index) { <li>@for (part of item; track $index) { @if (part.bold) { <strong>{{ part.text }}</strong> } @else { {{ part.text }} } }</li> }</ul>
              } @else {
                <p>@for (part of b.parts!; track $index) { @if (part.bold) { <strong>{{ part.text }}</strong> } @else { {{ part.text }} } }</p>
              }
            }
          </div>
          @if (t.cards?.length && !t.proposal) {
            <ul class="agent-cards">
              @for (c of t.cards!; track c.kind + c.id) {
                <li class="agent-card">
                  @if (c.image) {
                    <ui-photo class="agent-card-photo" [src]="c.image" [alt]="c.title" [label]="c.title" ratio="1/1" />
                  }
                  <div class="agent-card-body">
                    <p class="agent-card-title">{{ c.title }}</p>
                    @if (c.subtitle) { <p class="body-meta">{{ c.subtitle }}</p> }
                    @if (c.price) { <p class="agent-card-price">{{ c.price }}</p> }
                    @if (c.badges?.length) {
                      <p class="agent-card-badges">@for (b of c.badges!; track b) { <span class="badge badge-muted">{{ b }}</span> }</p>
                    }
                    <div class="agent-card-actions">
                      @if (c.kind !== 'booking') { <a class="btn btn-sm btn-outline" [routerLink]="c.link">View</a> }
                      <button type="button" class="btn btn-sm btn-dark" [disabled]="busy() || i !== turns().length - 1" (click)="choose(c)">Choose</button>
                    </div>
                  </div>
                </li>
              }
            </ul>
          }
          @if (t.proposal; as p) {
            <article class="proposal" [class.is-closed]="t.state !== 'open' && t.state !== 'running'" [attr.aria-label]="'Confirm: ' + p.title">
              <p class="proposal-eyebrow">Please confirm</p>
              <h3 class="proposal-title">{{ p.title }}</h3>
              <dl class="proposal-lines">
                @for (l of p.lines; track l.label) {
                  <div><dt>{{ l.label }}</dt><dd>{{ l.value }}</dd></div>
                }
                @if (p.total !== undefined) {
                  <div class="proposal-total"><dt>{{ p.totalLabel || 'Total' }}</dt><dd class="money">{{ money(p.total) }}</dd></div>
                }
              </dl>
              @if (p.note) { <p class="proposal-note">{{ p.note }}</p> }
              @switch (t.state) {
                @case ('open') {
                  <div class="proposal-actions">
                    <button type="button" class="btn btn-primary" (click)="confirm(i)">{{ p.confirmLabel }}</button>
                    <button type="button" class="btn btn-ghost" (click)="dismiss(i)">Don't do it</button>
                  </div>
                }
                @case ('running') {
                  <p class="proposal-status" role="status"><span class="spinner" aria-hidden="true"></span> Checking again and saving…</p>
                }
                @case ('dismissed') { <p class="proposal-status">Not done. Nothing was saved.</p> }
                @case ('replaced') { <p class="proposal-status">Replaced by the newer details below.</p> }
              }
              @if (t.outcome; as o) {
                <div class="outcome" [class.ok]="o.status === 'done'" [attr.role]="o.status === 'done' ? 'status' : 'alert'">
                  <p>{{ o.message }}</p>
                  @if (o.status === 'done' && o.links.length) {
                    <p class="outcome-links">@for (l of o.links; track l.url) { <a class="btn btn-sm btn-outline" [routerLink]="l.url">{{ l.label }}</a> }</p>
                  }
                  @if (o.status === 'login') {
                    <p class="outcome-links"><button type="button" class="btn btn-sm btn-dark" (click)="login()">Log in</button></p>
                  }
                </div>
              }
            </article>
          }
        }
        @if (busy()) {
          <div class="bubble thinking" role="status"><span class="spinner" aria-hidden="true"></span> Working on it… this can take up to 30 seconds.</div>
        }
        @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      </div>
      <form class="agent-input" (submit)="submit($event)">
        <label class="sr-only" [for]="inputId">Message</label>
        <textarea #box [id]="inputId" rows="2" maxlength="2000" [ngModel]="draft()" (ngModelChange)="draft.set($event)" name="draft"
          [placeholder]="plan() ? 'Answer, or change a detail' : 'e.g. Rent 100 white chairs from 12 to 14 Feb'"
          (keydown.enter)="enter($event)" [attr.aria-invalid]="inputError() ? 'true' : null"></textarea>
        <button type="submit" class="btn btn-primary" [disabled]="busy()">Send</button>
      </form>
      <div class="agent-foot">
        @if (inputError()) { <p class="field-error" role="alert">{{ inputError() }}</p> }
        @if (turns().length) { <button type="button" class="link-btn" (click)="reset()">New conversation</button> }
      </div>
    </section>
  `,
  styles: `
    :host { display: block; min-block-size: 0; }
    .agent { display: flex; flex-direction: column; gap: var(--space-3); block-size: 100%; min-block-size: 0; }
    .agent-log { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-3); min-block-size: 0; padding-block-end: var(--space-2); }
    .agent { container-type: inline-size; }
    .bubble { max-inline-size: 88%; padding: var(--space-3) var(--space-4); border-radius: var(--radius-lg); border-end-start-radius: 4px;
      background: var(--surface); line-height: 1.55; align-self: flex-start; overflow-wrap: break-word; display: grid; gap: var(--space-2); }
    .bubble.user { align-self: flex-end; border-end-start-radius: var(--radius-lg); border-end-end-radius: 4px; background: var(--fg); color: var(--bg); }
    .bubble.thinking { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--muted); }
    .bubble ul { display: grid; gap: var(--space-1); margin: 0; padding-inline-start: var(--space-5); }
    .bubble li::marker { color: var(--accent); }
    .bubble strong { font-weight: 600; }
    .bubble p, p, h3, dl, dd { margin: 0; }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .chips .chip { max-inline-size: 100%; white-space: normal; text-align: start; }
    .agent-cards { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3);
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); }
    .compact .agent-cards { grid-template-columns: 1fr; }
    .agent-card { display: flex; gap: var(--space-3); align-items: flex-start; padding: var(--space-3);
      border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg); min-inline-size: 0; }
    .agent-card-photo { inline-size: 72px; flex: none; }
    .agent-card-body { display: flex; flex-direction: column; gap: var(--space-1); min-inline-size: 0; }
    .agent-card-title, .agent-card-price { font-weight: 600; }
    .agent-card-badges { display: flex; flex-wrap: wrap; gap: var(--space-1); }
    .agent-card-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-start: var(--space-1); }
    .proposal { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-5);
      border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--bg); box-shadow: var(--elev-card, none); }
    .proposal:not(.is-closed) { border-color: var(--fg); }
    .proposal.is-closed { box-shadow: none; }
    .proposal-eyebrow { color: var(--accent); font-size: var(--text-xs); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .proposal-title { margin-block-start: calc(-1 * var(--space-2)); font-size: var(--text-lg); line-height: 1.3; overflow-wrap: break-word; }
    .proposal-lines { display: grid; gap: var(--space-2); padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--surface); font-size: var(--text-sm); }
    /* Label left, value right; the value keeps whole words and is never squeezed to a sliver. */
    .proposal-lines > div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, max-content); align-items: baseline; column-gap: var(--space-4); }
    .proposal-lines dt { color: var(--muted); }
    .proposal-lines dd { max-inline-size: 22ch; text-align: end; overflow-wrap: break-word; font-weight: 500; }
    .proposal-lines .money { max-inline-size: none; white-space: nowrap; }
    .proposal-total { margin-block-start: var(--space-1); padding-block-start: var(--space-3); border-block-start: 1px solid var(--border); }
    .proposal-total dt { color: var(--fg); font-weight: 600; }
    .proposal-total dd { color: var(--accent); font-family: var(--font-display); font-size: var(--text-lg); font-weight: 700; }
    .proposal-note { color: var(--muted); font-size: var(--text-sm); line-height: 1.5; }
    .proposal-actions, .outcome-links { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .proposal-actions .btn { flex: 1 1 auto; }
    .proposal-status { display: inline-flex; align-items: center; gap: var(--space-2); color: var(--muted); }
    .outcome { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-3); border-radius: var(--radius-md);
      background: var(--surface); border-inline-start: 3px solid var(--danger); }
    .outcome.ok { border-inline-start-color: var(--success, var(--fg)); }
    .agent-input { display: flex; gap: var(--space-2); align-items: flex-end; }
    .agent-input textarea { flex: 1; resize: vertical; min-block-size: 48px; padding: var(--space-3) var(--space-4); font: inherit;
      border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg); color: var(--fg); }
    .agent-input textarea:hover { border-color: var(--meta); }
    .agent-input textarea:focus-visible { outline: none; border-color: var(--fg); box-shadow: 0 0 0 1px var(--fg); }
    .agent-input textarea[aria-invalid='true'] { border-color: var(--danger); }
    .agent-foot { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); min-block-size: 0; }
    .agent-foot .link-btn { margin-inline-start: auto; }
    /* Narrow: the panel, or a phone. Long values go under their label; money stays on the right. */
    @container (max-width: 380px) {
      .proposal { padding: var(--space-4); }
      .proposal-lines { padding: var(--space-3); }
      .proposal-lines > div:not(.proposal-total) { grid-template-columns: minmax(0, 1fr); row-gap: 2px; }
      .proposal-lines > div:not(.proposal-total) dd { max-inline-size: none; text-align: start; }
      .bubble { max-inline-size: 94%; }
    }
  `,
})
export class CustomerAgentChat {
  private static count = 0;
  protected readonly inputId = `agent-input-${++CustomerAgentChat.count}`;
  private readonly api = inject(CustomerAgentApi);
  private readonly executor = inject(CustomerAgentExecutor);
  private readonly actions = inject(AiActions);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  readonly compact = input(false);
  readonly starters = input<string[]>(AGENT_STARTERS);

  /** A signal, so clearing it after a send also clears the box (the page has no zone to notice a plain field). */
  protected readonly draft = signal('');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');
  protected readonly turns = signal<Turn[]>([]);
  protected readonly plan = signal<AgentPlan | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly inputError = signal('');
  protected readonly money = jod;
  protected readonly blocks = textBlocks;

  constructor() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? 'null');
      if (saved && Array.isArray(saved.turns)) {
        // A confirm that was running when the page left can't be trusted: let the customer look.
        this.turns.set(saved.turns.map((t: Turn) => (t.state === 'running' ? { ...t, state: 'open' } : t)));
        this.plan.set(saved.plan ?? null);
        this.scroll();
      }
    } catch {
      sessionStorage.removeItem(STORE);
    }
  }

  protected enter(event: Event): void {
    const e = event as KeyboardEvent;
    if (!e.shiftKey) {
      e.preventDefault();
      void this.ask(this.draft());
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    void this.ask(this.draft());
  }

  protected choose(card: AgentCard): void {
    const label = card.kind === 'booking' ? `booking #${card.id}` : `${card.title} (${card.kind} id ${card.id})`;
    void this.ask(`I choose ${label}.`);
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
    this.draft.set('');
    // Clear the box itself too: ngModel writes back later and can miss a fast Enter.
    const box = this.box()?.nativeElement;
    if (box) box.value = '';
    // A new message replaces any proposal still waiting for Confirm.
    this.turns.update((all) => [...all.map((t) => (t.state === 'open' ? { ...t, state: 'replaced' as const } : t)), { role: 'user', content: message }]);
    this.busy.set(true);
    this.save();
    this.scroll();
    try {
      // Each turn goes with the cards it showed (ids included) and how its proposal ended, so a later
      // "2" or "yes" still refers to the right item and a finished task stays closed.
      const history = this.turns().map((t) => ({ role: t.role, content: historyText(t) }));
      const uid = await this.actions.uid();
      const reply = await firstValueFrom(this.api.ask(history, this.plan(), uid));
      this.plan.set(reply.plan);
      this.turns.update((all) => [...all, {
        role: 'assistant', content: reply.reply, cards: reply.cards,
        proposal: reply.proposal ?? undefined, state: reply.proposal ? 'open' : undefined,
      }]);
    } catch (error) {
      this.error.set(error instanceof AiError ? error.message : 'The AI request failed. Try again.');
    } finally {
      this.busy.set(false);
      this.save();
      this.scroll();
    }
  }

  protected async confirm(index: number): Promise<void> {
    const turn = this.turns()[index];
    if (!turn?.proposal || turn.state !== 'open') return;
    this.patch(index, { state: 'running', outcome: undefined });
    const outcome = await this.executor.run(turn.proposal);
    if (outcome.status === 'changed') {
      this.patch(index, { state: 'open', outcome, proposal: { ...turn.proposal, total: outcome.total } });
    } else if (outcome.status === 'done') {
      this.patch(index, { state: 'done', outcome });
      this.plan.set(null);
    } else {
      this.patch(index, { state: 'open', outcome });
    }
    this.save();
    this.scroll();
  }

  protected dismiss(index: number): void {
    this.patch(index, { state: 'dismissed' });
    this.plan.set(null);
    this.save();
  }

  protected login(): void {
    this.save();
    void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
  }

  protected reset(): void {
    this.turns.set([]);
    this.plan.set(null);
    this.error.set('');
    sessionStorage.removeItem(STORE);
  }

  private patch(index: number, change: Partial<Turn>): void {
    this.turns.update((all) => all.map((t, i) => (i === index ? { ...t, ...change } : t)));
  }

  private save(): void {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ turns: this.turns().slice(-30), plan: this.plan() }));
    } catch {
      /* storage full or blocked: the chat still works for this page view */
    }
  }

  private scroll(): void {
    afterNextRender(() => this.log()?.nativeElement.scrollTo({ top: 1e9, behavior: 'smooth' }), { injector: this.injector });
  }
}

type TextPart = { text: string; bold: boolean };
type TextBlock = { parts?: TextPart[]; items?: TextPart[][] };

/** Splits **bold** runs out of a line. */
function boldParts(line: string): TextPart[] {
  return line.split(/\*\*(.+?)\*\*/g).map((text, i) => ({ text, bold: i % 2 === 1 })).filter((p) => p.text);
}

/** A reply as paragraphs and bullet lists ("- ", "• " or "1. " lines), so the model's plain text reads cleanly. */
export function textBlocks(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = /^(?:[-•*]|\d+[.)])\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.items) last.items.push(boldParts(bullet[1]));
      else blocks.push({ items: [boldParts(bullet[1])] });
    } else {
      blocks.push({ parts: boldParts(line) });
    }
  }
  return blocks;
}
