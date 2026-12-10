import { UiPageHeader } from '../../../../shared/ui';
// Brief 11 · AI Equipment Condition Checker page (company). The company picks one of its products,
// uploads a photo, reviews the AI rating, then records it on a tracked unit (23) or edits the
// product in Manage Products (Saif's page; products.condition there is only new/used). Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import type { Product } from '../../../../models/product';
import { ProductsApi } from '../../../../services/products-api';
import { AdvancedSession } from '../advanced/advanced-session';
import { CONDITION_LABELS } from '../advanced/advanced-models';
import { ConditionCheck, type ConditionResult } from './condition-check';

@Component({
  selector: 'app-condition-page',
  imports: [FormsModule, RouterLink, ConditionCheck, UiPageHeader],
  template: `
    <div class="adv-page stack-6">
      <ui-page-header title="Equipment condition checker" description="Upload a photo of an item. The AI looks for scratches, damage and wear and suggests an initial condition rating. You review it and stay responsible for the real condition before publishing or renting.">
        <span headerMeta class="eyebrow">AI · Brief feature 11</span>
      </ui-page-header>
      <section class="card stack-4">
        <div class="field">
          <label for="product">Product (optional)</label>
          <select id="product" name="product" [(ngModel)]="productId">
            <option value="">Any item</option>
            @for (p of products(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
          </select>
          <p class="field-help">Choosing the product helps the AI and lets you save the result to a tracked unit.</p>
        </div>
        <app-condition-check [productName]="productName()" (result)="chosen.set($event)" />
      </section>
      @if (chosen(); as c) {
        <section class="card stack-3" aria-live="polite">
          <h2>Confirmed rating: {{ labels[c.rating] }}</h2>
          <p class="body-muted">Choose where to use it.</p>
          <div class="row">
            <button type="button" class="btn btn-primary" (click)="toUnit(c)" [disabled]="!productId">Record on a tracked unit</button>
            <a routerLink="/company/products" class="btn btn-secondary">Edit the product listing</a>
          </div>
          @if (!productId) { <p class="field-help">Choose a product above to record the rating on one of its units.</p> }
        </section>
      }
    </div>
  `,
  styleUrl: '../advanced/advanced.css',
})
export class ConditionPage {
  private readonly productsApi = inject(ProductsApi);
  private readonly session = inject(AdvancedSession);
  private readonly router = inject(Router);
  protected readonly products = signal<Product[]>([]);
  protected readonly chosen = signal<ConditionResult | null>(null);
  protected readonly labels = CONDITION_LABELS;
  protected productId = '';

  constructor() {
    void this.session.companyId().then(async (companyId) => {
      if (!companyId) return;
      this.products.set(await firstValueFrom(this.productsApi.list({ companyId }).pipe(catchError(() => of([] as Product[])))));
    });
  }

  protected productName(): string {
    return this.products().find((p) => p.id === this.productId)?.name ?? '';
  }

  protected toUnit(c: ConditionResult): void {
    void this.router.navigate(['/company/equipment'], {
      queryParams: { product: this.productId, condition: c.rating, note: [c.summary, ...c.findings].join('\n').slice(0, 900) },
    });
  }
}
