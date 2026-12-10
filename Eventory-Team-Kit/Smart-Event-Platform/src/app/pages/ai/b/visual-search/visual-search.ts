import { UiPageHeader } from '../../../../shared/ui';
// Brief 15 · AI Visual Product Search (customer). Upload a photo of a chair, light or stage seen
// elsewhere; AI identifies it and shows similar products with companies, prices and rent/buy
// actions (shared AI cards). Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { imageFileToDataUrl } from '../../../../services/ai-api';
import { AiApiB, type VisualSearchResult } from '../../../../services/ai-api.b';
import { AiCards } from '../../../../shared/ai/ai-cards';

@Component({
  selector: 'app-visual-search',
  imports: [FormsModule, RouterLink, AiCards, UiPageHeader],
  template: `
    <div class="adv-page stack-6">
      <ui-page-header title="Search by photo" description="Saw a chair, light or stage you liked somewhere else? Upload a photo and we'll find similar items on Eventory to rent or buy.">
        <span headerMeta class="eyebrow">AI · Brief feature 15</span>
      </ui-page-header>
      <section class="card stack-4">
        <div class="grid-2">
          <div class="field">
            <label for="photo">Photo of the item</label>
            <input id="photo" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)" />
          </div>
          <div class="field">
            <label for="offer">I want to</label>
            <select id="offer" name="offer" [(ngModel)]="offerType">
              <option value="">Rent or buy</option><option value="rent">Rent</option><option value="sale">Buy</option>
            </select>
          </div>
        </div>
        @if (photo()) { <img class="preview" [src]="photo()" alt="Your photo" /> }
        <div><button type="button" class="btn btn-primary" (click)="search()" [disabled]="busy() || !photo()">{{ busy() ? 'Searching… (up to 30 s)' : 'Find similar products' }}</button></div>
        @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      </section>

      @if (result(); as r) {
        <section class="stack-4" aria-live="polite">
          <div class="card stack-2">
            <h2>We think it's: {{ r.itemType }}</h2>
            <p>{{ r.description }}</p>
            <p>@for (a of r.attributes; track a) { <span class="badge badge-muted">{{ a }}</span> }</p>
            <p class="body-meta">Searched for: {{ r.queries.join(', ') }}</p>
          </div>
          @if (r.cards.length) {
            <app-ai-cards [cards]="r.cards" />
          } @else {
            <div class="card stack-2">
              <p>No similar products are listed on Eventory yet.</p>
              <div class="row">
                <a routerLink="/rfqs/new" class="btn btn-dark btn-sm">Ask suppliers for a quote</a>
                <a routerLink="/products" class="btn btn-secondary btn-sm">Browse all products</a>
              </div>
            </div>
          }
        </section>
      }
    </div>
  `,
  styleUrl: '../advanced/advanced.css',
  styles: `.preview { max-inline-size: 240px; border-radius: var(--radius-md); }`,
})
export class VisualSearchPage {
  private readonly ai = inject(AiApiB);
  protected readonly photo = signal('');
  protected readonly result = signal<VisualSearchResult | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected offerType: '' | 'rent' | 'sale' = '';

  protected async pick(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.error.set('');
    try {
      this.photo.set(await imageFileToDataUrl(file, 1200));
      this.result.set(null);
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  protected async search(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.result.set(await firstValueFrom(this.ai.visualSearch({ image: this.photo(), offerType: this.offerType || undefined })));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
