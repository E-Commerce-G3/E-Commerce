import { UiPageHeader } from '../../../../shared/ui';
// Brief 7: AI Rental Advisor (rent or buy?). Agent A.
// Opens with ?productId=... preselected (e.g. linked from a product).
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Product } from '../../../../models/product';
import { AiError } from '../../../../services/ai-api';
import { AiApiA, type RentalAdvice } from '../../../../services/ai-api.a';
import { ProductsApi } from '../../../../services/products-api';
import { AiCards } from '../../../../shared/ai/ai-cards';
import { wholeNumber } from '../form-checks';

@Component({
  selector: 'app-rental-advisor',
  imports: [FormsModule, AiCards, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Rent or buy?" description="Tell me how often you'll use the equipment. I'll work out the real cost of renting against buying and tell you which is cheaper.">
        <span headerMeta class="eyebrow">AI · Brief feature 7</span>
      </ui-page-header>

      <form class="card ai-result ai-form" (submit)="advise($event)" novalidate>
        <div class="field wide" [class.invalid]="errors()['product']">
          <label for="product">Product</label>
          <select id="product" name="product" [(ngModel)]="productId">
            <option value="">Choose a product…</option>
            @for (p of products(); track p.id) {
              <option [value]="p.id">{{ p.name }}{{ p.salePrice ? ' · buy ' + p.salePrice + ' JOD' : '' }}{{ p.dailyRentalPrice ? ' · rent ' + p.dailyRentalPrice + ' JOD/day' : '' }}</option>
            }
          </select>
          <p class="field-error">{{ errors()['product'] || loadError() }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['quantity']">
          <label for="qty">Quantity</label>
          <input id="qty" name="qty" type="number" min="1" step="1" [(ngModel)]="quantity" />
          <p class="field-error">{{ errors()['quantity'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['daysPerUse']">
          <label for="days">Days per event</label>
          <input id="days" name="days" type="number" min="1" step="1" [(ngModel)]="daysPerUse" />
          <p class="field-error">{{ errors()['daysPerUse'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['usesPerYear']">
          <label for="uses">Events per year</label>
          <input id="uses" name="uses" type="number" min="1" step="1" [(ngModel)]="usesPerYear" />
          <p class="field-error">{{ errors()['usesPerYear'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['years']">
          <label for="years">For how many years</label>
          <input id="years" name="years" type="number" min="1" max="10" step="1" [(ngModel)]="years" />
          <p class="field-error">{{ errors()['years'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['transport']">
          <label for="transport">Your own transport per event (JOD, if you buy)</label>
          <input id="transport" name="transport" type="number" min="0" step="0.5" [(ngModel)]="transportPerUse" />
          <p class="field-error">{{ errors()['transport'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['storage']">
          <label for="storage">Storage and upkeep per year (JOD, if you buy)</label>
          <input id="storage" name="storage" type="number" min="0" step="1" [(ngModel)]="storagePerYear" />
          <p class="field-error">{{ errors()['storage'] }}</p>
        </div>
        <div class="ai-form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Calculating…' : 'Compare rent and buy' }}</button>
        </div>
      </form>

      @if (error()) {<p class="alert alert-danger" role="alert">{{ error() }}</p>}

      @if (advice(); as a) {
        <section class="card ai-result stack-4" aria-labelledby="verdict">
          <p class="eyebrow">Recommendation</p>
          <h2 id="verdict">{{ a.recommendation === 'rent' ? 'Rent it' : 'Buy it' }}{{ a.savings ? ' and save ' + a.savings + ' JOD' : '' }}</h2>
          <dl class="ai-kv">
            @if (a.rent) {<div><dt>Renting, {{ a.totalUses }} events</dt><dd>{{ a.rent.total }} JOD</dd></div>}
            @if (a.buy) {<div><dt>Buying</dt><dd>{{ a.buy.total }} JOD</dd></div>}
            @if (a.breakEvenUses) {<div><dt>Buying pays off after</dt><dd>{{ a.breakEvenUses }} events</dd></div>}
            @if (a.rent) {<div><dt>Refundable deposit per rental</dt><dd>{{ a.rent.refundableDepositPerUse }} JOD</dd></div>}
          </dl>
          <p class="ai-answer">{{ a.explanation }}</p>
          @if (a.buy) {<p class="body-meta">Buying includes {{ a.buy.includes }}.</p>}
          <app-ai-cards [cards]="[a.card]" [compact]="true" />
        </section>
      }
    </div>
  `,
})
export class RentalAdvisorPage {
  private readonly api = inject(AiApiA);
  protected readonly products = signal<Product[]>([]);
  protected readonly loadError = signal('');
  protected productId = inject(ActivatedRoute).snapshot.queryParamMap.get('productId') ?? '';
  protected quantity: number | null = 10;
  protected daysPerUse: number | null = 2;
  protected usesPerYear: number | null = 4;
  protected years: number | null = 1;
  protected transportPerUse: number | null = 0;
  protected storagePerYear: number | null = 0;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly advice = signal<RentalAdvice | null>(null);

  constructor() {
    inject(ProductsApi)
      .list()
      .subscribe({
        next: (list) =>
          this.products.set(list.filter((p) => Number(p.salePrice) > 0 || Number(p.dailyRentalPrice) > 0)),
        error: () => this.loadError.set('Products could not be loaded. Refresh to try again.'),
      });
  }

  protected async advise(event: Event): Promise<void> {
    event.preventDefault();
    const e: Record<string, string> = {};
    if (!this.productId) e['product'] = 'Choose a product.';
    if (!wholeNumber(this.quantity, 1, 10000)) e['quantity'] = 'Enter a whole number from 1 to 10,000.';
    if (!wholeNumber(this.daysPerUse, 1, 365)) e['daysPerUse'] = 'Enter a whole number of days from 1 to 365.';
    if (!wholeNumber(this.usesPerYear, 1, 365)) e['usesPerYear'] = 'Enter a whole number from 1 to 365.';
    if (!wholeNumber(this.years, 1, 10)) e['years'] = 'Enter a whole number from 1 to 10.';
    if (this.transportPerUse === null || this.transportPerUse < 0) e['transport'] = 'Enter 0 or more.';
    if (this.storagePerYear === null || this.storagePerYear < 0) e['storage'] = 'Enter 0 or more.';
    this.errors.set(e);
    if (Object.keys(e).length) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.advice.set(
        await firstValueFrom(
          this.api.rentalAdvice({
            productId: this.productId,
            quantity: this.quantity!,
            daysPerUse: this.daysPerUse!,
            usesPerYear: this.usesPerYear!,
            years: this.years!,
            transportPerUse: this.transportPerUse!,
            storagePerYear: this.storagePerYear!,
          }),
        ),
      );
    } catch (err) {
      this.error.set(err instanceof AiError ? err.message : 'The advice failed. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
