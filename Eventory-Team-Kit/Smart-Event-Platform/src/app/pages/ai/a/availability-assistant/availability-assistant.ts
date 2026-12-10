import { UiPageHeader } from '../../../../shared/ui';
// Brief 8: AI Availability Assistant. Agent A.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError } from '../../../../services/ai-api';
import { AiApiA, type AvailabilityAnswer } from '../../../../services/ai-api.a';
import { AiCards } from '../../../../shared/ai/ai-cards';
import { dateErrors } from '../form-checks';

@Component({
  selector: 'app-availability-assistant',
  imports: [FormsModule, AiCards, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Is it available?" description="Ask in your own words. I check real stock for every day you need it, and split the order across companies if one doesn't have enough.">
        <span headerMeta class="eyebrow">AI</span>
      </ui-page-header>

      <form class="card ai-result ai-form" (submit)="check($event)" novalidate>
        <div class="field wide" [class.invalid]="errors()['request']">
          <label for="req">What do you need?</label>
          <textarea id="req" name="req" rows="2" maxlength="600" [(ngModel)]="request"
            placeholder="e.g. 60 chairs from 2026-12-20 to 2026-12-22"></textarea>
          <p class="field-help">{{ fromItem ? 'Replace … with your dates, or fill in the date fields below.' : 'Include the item, how many and the dates. You can also fill the fields below instead.' }}</p>
          <p class="field-error">{{ errors()['request'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['quantity']">
          <label for="qty">Quantity (optional)</label>
          <input id="qty" name="qty" type="number" min="1" step="1" [(ngModel)]="quantity" />
          <p class="field-error">{{ errors()['quantity'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['startDate']">
          <label for="start">Start date (optional)</label>
          <input id="start" name="start" type="date" [(ngModel)]="startDate" />
          <p class="field-error">{{ errors()['startDate'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['endDate']">
          <label for="end">End date (optional)</label>
          <input id="end" name="end" type="date" [(ngModel)]="endDate" />
          <p class="field-error">{{ errors()['endDate'] }}</p>
        </div>
        <div class="ai-form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Checking…' : 'Check availability' }}</button>
          @if (busy()) {<span class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>Checking stock for every day…</span>}
        </div>
      </form>

      @if (error()) {<p class="alert alert-danger" role="alert">{{ error() }}</p>}

      @if (answer(); as a) {
        <section class="card ai-result stack-4" aria-labelledby="ans">
          <p class="eyebrow">{{ a.request.quantity }} × {{ a.request.item }} · {{ a.request.startDate }} to {{ a.request.endDate }} ({{ a.request.days }} days)</p>
          <h2 id="ans">
            <span class="badge" [class.badge-success]="a.status === 'available'" [class.badge-info]="a.status === 'split'"
              [class.badge-warn]="a.status === 'partial'" [class.badge-danger]="a.status === 'unavailable'">{{ statusLabel[a.status] }}</span>
          </h2>
          <p class="ai-answer">{{ a.reply }}</p>
          @if (a.candidates.length) {
            <table class="ai-table">
              <caption class="sr-only">Every matching item</caption>
              <thead><tr><th>Item</th><th>Company</th><th>Free for all days</th><th>Price per day</th></tr></thead>
              <tbody>
                @for (c of a.candidates; track $index) {
                  <tr><td>{{ c.name }}</td><td>{{ c.company }}</td><td>{{ c.availableForAllDays }} of {{ c.stock }}</td><td>{{ c.dailyPrice }} JOD</td></tr>
                }
              </tbody>
            </table>
          }
          <app-ai-cards [cards]="a.cards" />
        </section>
      }
    </div>
  `,
})
export class AvailabilityAssistantPage {
  private readonly api = inject(AiApiA);
  protected request = '';
  protected quantity: number | null = null;
  protected startDate = '';
  protected endDate = '';
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly answer = signal<AvailabilityAnswer | null>(null);
  protected readonly statusLabel = { available: 'Available', split: 'Available if split', partial: 'Partly available', unavailable: 'Not available' };
  /** Opened from a product or rental page (`?item=<product name>`): the question is prefilled. */
  protected readonly fromItem = (inject(ActivatedRoute).snapshot.queryParamMap.get('item') ?? '').trim().slice(0, 120);

  constructor() {
    if (this.fromItem) this.request = `Is ${this.fromItem} available from … to …?`;
  }

  protected async check(event: Event): Promise<void> {
    event.preventDefault();
    const e: Record<string, string> = {};
    if (!this.request.trim()) e['request'] = 'Describe what you need.';
    else if (this.request.includes('…') && !this.startDate) e['request'] = 'Replace … with your dates, or fill in the start date below.';
    if (this.quantity !== null && (!Number.isInteger(this.quantity) || this.quantity < 1)) e['quantity'] = 'Enter a whole number of at least 1.';
    if (this.startDate || this.endDate) Object.assign(e, dateErrors(this.startDate, this.endDate || this.startDate));
    this.errors.set(e);
    if (Object.keys(e).length) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.answer.set(
        await firstValueFrom(
          this.api.checkAvailability({
            request: this.request.trim(),
            quantity: this.quantity ?? undefined,
            startDate: this.startDate || undefined,
            endDate: this.endDate || this.startDate || undefined,
          }),
        ),
      );
    } catch (err) {
      this.error.set(err instanceof AiError ? err.message : 'The check failed. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
