// Brief 18 · AI Contract & Quote Analyzer, as a panel: analyses the documents it is given
// (RFQ bids, a contract) and shows the result. Also used by the standalone analyzer page. Agent B.
import { Component, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AiApiB, type QuoteAnalysis, type QuoteDocument } from '../../../../services/ai-api.b';
import { jod } from '../advanced/advanced-models';

@Component({
  selector: 'app-quote-insight',
  template: `
    <section class="card stack-3" aria-live="polite">
      <div class="row spread">
        <div class="stack-2">
          <h2>{{ heading() }}</h2>
          <p class="body-muted">AI reads the {{ offers().length > 1 ? 'offers' : 'document' }}, flags hidden costs and risky terms{{ offers().length > 1 ? ' and recommends one' : '' }}. Check the result before you decide.</p>
        </div>
        @if (showButton()) {
          <button type="button" class="btn btn-secondary" (click)="run()" [disabled]="busy() || !offers().length">
            {{ busy() ? 'Analysing… (up to a minute)' : result() ? 'Analyse again' : 'Analyse with AI' }}
          </button>
        }
      </div>
      @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      @if (result(); as r) {
        @if (r.summary) { <p>{{ r.summary }}</p> }
        @if (r.recommended) {
          <div class="alert alert-success stack-2">
            <p><strong>Recommended: {{ r.recommended }}</strong></p>
            <ul>@for (reason of r.reasons; track reason) { <li>{{ reason }}</li> }</ul>
          </div>
        } @else if (r.reasons.length) {
          <div class="alert alert-info stack-2">
            <p><strong>Worth negotiating</strong></p>
            <ul>@for (reason of r.reasons; track reason) { <li>{{ reason }}</li> }</ul>
          </div>
        }
        <div class="insight-grid">
          @for (o of r.offers; track o.name) {
            <article class="card stack-2" [class.best]="o.name === r.recommended">
              <h3>{{ o.name }}</h3>
              <p class="body-meta">{{ o.documentType }}</p>
              <dl class="meta-list">
                <dt>Total</dt><dd>{{ jod(o.total) }}</dd>
                <dt>Deposit</dt><dd>{{ jod(o.deposit) }}</dd>
                <dt>Delivery</dt><dd>{{ jod(o.deliveryFee) }}</dd>
                <dt>Valid until</dt><dd>{{ o.validUntil ?? '—' }}</dd>
                <dt>Payment</dt><dd>{{ o.paymentTerms || '—' }}</dd>
                <dt>Cancellation</dt><dd>{{ o.cancellationPolicy || '—' }}</dd>
              </dl>
              @if (o.hiddenCosts.length) {
                <p><span class="badge badge-warn">Hidden or extra costs</span></p>
                <ul>@for (x of o.hiddenCosts; track x) { <li>{{ x }}</li> }</ul>
              }
              @if (o.risks.length) {
                <p><span class="badge badge-danger">Risks</span></p>
                <ul>@for (x of o.risks; track x) { <li>{{ x }}</li> }</ul>
              }
              @if (o.keyTerms.length) {
                <p><span class="badge badge-info">Key terms</span></p>
                <ul>@for (x of o.keyTerms; track x) { <li>{{ x }}</li> }</ul>
              }
              @if (o.missing.length) {
                <p><span class="badge badge-muted">Missing</span></p>
                <ul>@for (x of o.missing; track x) { <li>{{ x }}</li> }</ul>
              }
            </article>
          }
        </div>
      }
    </section>
  `,
  styleUrl: '../advanced/advanced.css',
  styles: `
    .insight-grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
    ul { margin: 0; padding-inline-start: var(--space-5); }
  `,
})
export class QuoteInsight {
  private readonly ai = inject(AiApiB);
  readonly offers = input.required<QuoteDocument[]>();
  readonly context = input('');
  readonly heading = input('AI offer analysis');
  readonly showButton = input(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<QuoteAnalysis | null>(null);
  protected readonly jod = jod;

  async run(): Promise<void> {
    this.error.set('');
    this.busy.set(true);
    try {
      this.result.set(await firstValueFrom(this.ai.quoteAnalyzer({ offers: this.offers(), context: this.context() })));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
