// Brief 7 · AI Rental Advisor, inline on Rental Details (page 11). Owner: Ghaith (P2).
// Same API as the standalone /ai/rent-or-buy page (AiApiA.rentalAdvice): the product, quantity
// and days per event come from the booking card, so only how often the customer rents is asked.
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError } from '../../../services/ai-api';
import { AiApiA, type RentalAdvice } from '../../../services/ai-api.a';
import { CurrencyNote, MoneyPipe } from '../../../shared/i18n/locale';
import { wholeNumber } from '../../ai/a/form-checks';

@Component({
  selector: 'app-rent-or-buy-panel',
  imports: [RouterLink, MoneyPipe, CurrencyNote],
  template: `
    <section class="card rob" aria-labelledby="rob-title">
      <button type="button" class="rob-toggle" [attr.aria-expanded]="open()" aria-controls="rob-body" (click)="open.set(!open())">
        <span class="stack-1">
          <span class="eyebrow">AI advisor</span>
          <span id="rob-title" class="rob-title">Rent or buy?</span>
          <span class="body-meta">Compare the real cost of renting {{ productName() }} against buying it.</span>
        </span>
        <span class="chev" aria-hidden="true">{{ open() ? '−' : '+' }}</span>
      </button>

      @if (open()) {
        <div id="rob-body" class="rob-body stack-4">
          <p class="body-meta">
            Using {{ quantity() }} {{ quantity() === 1 ? 'item' : 'items' }} for {{ days() }} {{ days() === 1 ? 'day' : 'days' }} per event,
            from {{ fromCard() ? 'your dates and quantity' : 'the defaults below' }}.
          </p>
          <form class="rob-form" novalidate (submit)="$event.preventDefault(); advise()">
            <div class="field" [class.invalid]="errors()['quantity']">
              <label for="rob-qty">Quantity</label>
              <input id="rob-qty" type="number" min="1" step="1" inputmode="numeric" [value]="quantity()"
                (input)="quantity.set(num($event))" [attr.aria-invalid]="!!errors()['quantity']" aria-describedby="rob-qty-err" />
              <p id="rob-qty-err" class="field-error">{{ errors()['quantity'] }}</p>
            </div>
            <div class="field" [class.invalid]="errors()['days']">
              <label for="rob-days">Days per event</label>
              <input id="rob-days" type="number" min="1" step="1" inputmode="numeric" [value]="days()"
                (input)="days.set(num($event))" [attr.aria-invalid]="!!errors()['days']" aria-describedby="rob-days-err" />
              <p id="rob-days-err" class="field-error">{{ errors()['days'] }}</p>
            </div>
            <div class="field" [class.invalid]="errors()['uses']">
              <label for="rob-uses">Events per year</label>
              <input id="rob-uses" type="number" min="1" step="1" inputmode="numeric" [value]="usesPerYear()"
                (input)="usesPerYear.set(num($event))" [attr.aria-invalid]="!!errors()['uses']" aria-describedby="rob-uses-err" />
              <p id="rob-uses-err" class="field-error">{{ errors()['uses'] }}</p>
            </div>
            <div class="field" [class.invalid]="errors()['years']">
              <label for="rob-years">For how many years</label>
              <input id="rob-years" type="number" min="1" max="10" step="1" inputmode="numeric" [value]="years()"
                (input)="years.set(num($event))" [attr.aria-invalid]="!!errors()['years']" aria-describedby="rob-years-err" />
              <p id="rob-years-err" class="field-error">{{ errors()['years'] }}</p>
            </div>
            <div class="rob-actions">
              <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Comparing…' : 'Compare rent and buy' }}</button>
            </div>
          </form>

          <div aria-live="polite">
            @if (busy()) {
              <p class="rob-working" role="status">Working out both costs. This can take up to a minute…</p>
            } @else if (error()) {
              <div class="alert alert-danger" role="alert">
                <p>{{ error() }}</p>
                <button type="button" class="btn btn-secondary btn-sm" (click)="advise()">Try again</button>
              </div>
            } @else if (advice(); as a) {
              <div class="rob-result stack-3">
                <p class="rob-verdict">
                  <span class="badge" [class.badge-success]="a.recommendation === 'rent'" [class.badge-info]="a.recommendation === 'buy'">
                    {{ a.recommendation === 'rent' ? 'Rent it' : 'Buy it' }}
                  </span>
                  @if (a.savings) { <strong>Save {{ a.savings | money }}</strong> }
                </p>
                <dl class="rob-kv">
                  @if (a.rent) { <div><dt>Renting, {{ a.totalUses }} events</dt><dd>{{ a.rent.total | money }}</dd></div> }
                  @if (a.buy) { <div><dt>Buying</dt><dd>{{ a.buy.total | money }}</dd></div> }
                  @if (a.breakEvenUses) { <div><dt>Buying pays off after</dt><dd>{{ a.breakEvenUses }} events</dd></div> }
                  @if (a.rent) { <div><dt>Refundable deposit per rental</dt><dd>{{ a.rent.refundableDepositPerUse | money }}</dd></div> }
                </dl>
                <p class="rob-text">{{ a.explanation | money }}</p>
                @if (a.buy) { <p class="body-meta">Buying includes {{ a.buy.includes }}.</p> }
                @if (!a.buy) { <p class="body-meta">This product isn't sold, so renting is the only option.</p> }
                <app-currency-note />
                @if (a.recommendation === 'buy' && a.buy) {
                  <a class="btn btn-secondary btn-sm" [routerLink]="['/products', productId()]">See buying options</a>
                }
              </div>
            } @else {
              <p class="body-muted">Set how often you rent, then compare. Nothing is booked.</p>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    p { margin: 0; }
    .rob { padding: 0; overflow: hidden; }
    .rob-toggle { all: unset; box-sizing: border-box; display: flex; gap: var(--space-4); align-items: center; justify-content: space-between;
      inline-size: 100%; padding: var(--space-5); cursor: pointer; min-block-size: 44px; }
    .rob-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: inherit; }
    .rob-toggle > span:first-child { display: flex; flex-direction: column; gap: var(--space-1); }
    .rob-title { font-size: var(--text-lg); font-weight: 700; }
    .chev { flex: none; display: grid; place-items: center; inline-size: 36px; block-size: 36px; border-radius: var(--radius-pill);
      background: var(--surface); font-size: var(--text-lg); }
    .rob-body { padding-inline: var(--space-5); padding-block-end: var(--space-5); }
    .rob-form { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); align-items: start; }
    .rob-actions { grid-column: 1 / -1; }
    .rob-working { color: var(--muted); font-style: italic; }
    .rob-verdict { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
    .rob-kv { margin: 0; display: grid; gap: var(--space-2); grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
    .rob-kv div { padding: var(--space-3); border-radius: var(--radius-md); background: var(--surface); }
    .rob-kv dt { font-size: var(--text-sm); color: var(--muted); }
    .rob-kv dd { margin: 0; font-weight: 600; }
    .rob-text { white-space: pre-line; }
  `,
})
export class RentOrBuyPanel {
  private readonly api = inject(AiApiA);
  readonly productId = input.required<string>();
  readonly productName = input('this item');
  /** From the booking card; null while its value is missing or invalid. */
  readonly cardQuantity = input<number | null>(null);
  readonly cardDays = input<number | null>(null);

  protected readonly open = signal(false);
  protected readonly quantity = linkedSignal<number | null>(() => this.cardQuantity() ?? 1);
  protected readonly days = linkedSignal<number | null>(() => this.cardDays() ?? 2);
  protected readonly usesPerYear = signal<number | null>(4);
  protected readonly years = signal<number | null>(1);
  protected readonly fromCard = computed(() => this.cardQuantity() !== null && this.cardDays() !== null);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly advice = signal<RentalAdvice | null>(null);

  protected num(event: Event): number | null {
    const v = (event.target as HTMLInputElement).value.trim();
    return v === '' ? null : Number(v);
  }

  protected async advise(): Promise<void> {
    if (this.busy()) return;
    const e: Record<string, string> = {};
    if (!wholeNumber(this.quantity(), 1, 10000)) e['quantity'] = 'Enter a whole number from 1 to 10,000.';
    if (!wholeNumber(this.days(), 1, 365)) e['days'] = 'Enter 1 to 365 days.';
    if (!wholeNumber(this.usesPerYear(), 1, 365)) e['uses'] = 'Enter 1 to 365.';
    if (!wholeNumber(this.years(), 1, 10)) e['years'] = 'Enter 1 to 10.';
    this.errors.set(e);
    if (Object.keys(e).length) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.advice.set(
        await firstValueFrom(
          this.api.rentalAdvice({
            productId: this.productId(),
            quantity: this.quantity()!,
            daysPerUse: this.days()!,
            usesPerYear: this.usesPerYear()!,
            years: this.years()!,
          }),
        ),
      );
    } catch (err) {
      this.error.set(err instanceof AiError ? err.message : 'The comparison failed. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
