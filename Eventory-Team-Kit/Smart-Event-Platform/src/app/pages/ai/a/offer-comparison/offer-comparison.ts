import { UiPageHeader } from '../../../../shared/ui';
// Brief 4: AI Smart Offer Comparison. Agent A.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError } from '../../../../services/ai-api';
import { AiApiA, type OfferComparisonResult } from '../../../../services/ai-api.a';
import { AiCards } from '../../../../shared/ai/ai-cards';
import { dateErrors } from '../form-checks';

@Component({
  selector: 'app-offer-comparison',
  imports: [FormsModule, AiCards, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Compare offers" description="Compare the same item from different companies on price, stock for your dates, rating and terms, and see which fits you best.">
        <span headerMeta class="eyebrow">AI · Brief feature 4</span>
      </ui-page-header>

      <form class="card ai-result ai-form" (submit)="compare($event)" novalidate>
        <div class="field wide" [class.invalid]="errors()['query']">
          <label for="q">Item</label>
          <input id="q" name="q" [(ngModel)]="query" placeholder="e.g. chair, LED screen, speaker" maxlength="120" />
          <p class="field-error">{{ errors()['query'] }}</p>
        </div>
        <div class="field">
          <label for="mode">I want to</label>
          <select id="mode" name="mode" [(ngModel)]="mode">
            <option value="rent">Rent</option>
            <option value="buy">Buy</option>
          </select>
        </div>
        <div class="field" [class.invalid]="errors()['quantity']">
          <label for="qty">Quantity</label>
          <input id="qty" name="qty" type="number" min="1" step="1" [(ngModel)]="quantity" />
          <p class="field-error">{{ errors()['quantity'] }}</p>
        </div>
        @if (mode === 'rent') {
          <div class="field" [class.invalid]="errors()['startDate']">
            <label for="start">Start date</label>
            <input id="start" name="start" type="date" [(ngModel)]="startDate" />
            <p class="field-error">{{ errors()['startDate'] }}</p>
          </div>
          <div class="field" [class.invalid]="errors()['endDate']">
            <label for="end">End date</label>
            <input id="end" name="end" type="date" [(ngModel)]="endDate" />
            <p class="field-error">{{ errors()['endDate'] }}</p>
          </div>
        }
        <div class="field wide">
          <label for="criteria">What matters most to you? (optional)</label>
          <input id="criteria" name="criteria" [(ngModel)]="criteria" maxlength="400" placeholder="e.g. lowest total price, new condition, best rating" />
        </div>
        <div class="ai-form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Comparing…' : 'Compare offers' }}</button>
          @if (busy()) {<span class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>The AI is comparing offers. This can take 20 seconds.</span>}
        </div>
      </form>

      @if (error()) {<p class="alert alert-danger" role="alert">{{ error() }}</p>}

      @if (result(); as r) {
        <section class="stack-4" aria-labelledby="best">
          <div class="card ai-result stack-2">
            <h2 id="best">Recommendation</h2>
            <p class="ai-answer">{{ r.summary }}</p>
          </div>
          <ol class="ai-list">
            @for (o of r.offers; track o.card.id) {
              <li class="card ai-result stack-3">
                <p class="eyebrow">#{{ o.rank }} · {{ o.verdict }}</p>
                <dl class="ai-kv">
                  <div><dt>Company</dt><dd>{{ o.offer.company }}</dd></div>
                  @if (o.offer['quote']) {
                    <div><dt>Total for your dates</dt><dd>{{ o.offer['quote'].totalPrice }} JOD</dd></div>
                    <div><dt>Free for all your days</dt><dd>{{ o.offer['availableForDates'] }}</dd></div>
                  } @else if (o.offer['total'] !== undefined) {
                    <div><dt>Total</dt><dd>{{ o.offer['total'] }} JOD</dd></div>
                    <div><dt>In stock</dt><dd>{{ o.offer['stock'] }}</dd></div>
                  }
                  <div><dt>Rating</dt><dd>{{ o.offer['rating'] ?? 'No reviews' }}</dd></div>
                </dl>
                @if (!o.offer.enoughStock) {<p class="badge badge-warn">Not enough stock for {{ quantity }}</p>}
                <ul>
                  @for (reason of o.reasons; track $index) {<li>{{ reason }}</li>}
                </ul>
                <app-ai-cards [cards]="[o.card]" [compact]="true" />
              </li>
            }
          </ol>
        </section>
      }
    </div>
  `,
})
export class OfferComparisonPage {
  private readonly api = inject(AiApiA);
  protected query = inject(ActivatedRoute).snapshot.queryParamMap.get('q') ?? '';
  protected mode: 'rent' | 'buy' = 'rent';
  protected quantity: number | null = 1;
  protected startDate = '';
  protected endDate = '';
  protected criteria = '';
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly result = signal<OfferComparisonResult | null>(null);

  protected async compare(event: Event): Promise<void> {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!this.query.trim()) errors['query'] = 'Enter the item to compare.';
    if (!Number.isInteger(this.quantity) || (this.quantity ?? 0) < 1) errors['quantity'] = 'Enter a whole number of at least 1.';
    if (this.mode === 'rent') Object.assign(errors, dateErrors(this.startDate, this.endDate));
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.result.set(
        await firstValueFrom(
          this.api.compareOffers({
            query: this.query.trim(),
            mode: this.mode,
            quantity: this.quantity!,
            startDate: this.mode === 'rent' ? this.startDate : undefined,
            endDate: this.mode === 'rent' ? this.endDate : undefined,
            criteria: this.criteria.trim(),
          }),
        ),
      );
    } catch (e) {
      this.error.set(e instanceof AiError ? e.message : 'The comparison failed. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
