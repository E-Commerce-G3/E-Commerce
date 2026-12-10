import { UiPageHeader } from '../../../../shared/ui';
// Brief 18 · AI Contract & Quote Analyzer page: paste or photograph up to 4 quotes, rental
// agreements or service contracts; the AI extracts the terms, flags hidden costs and compares them. Agent B.
import { Component, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { imageFileToDataUrl } from '../../../../services/ai-api';
import type { QuoteDocument } from '../../../../services/ai-api.b';
import { QuoteInsight } from './quote-insight';

interface DocForm {
  name: string;
  text: string;
  image: string;
  fileName: string;
}

const EXAMPLE = `Quotation Q-2291 — Royal Events Rentals
Valid until 2026-12-30
120 x Chiavari chairs @ 2.5 JOD = 300 JOD
12 x Round tables @ 8 JOD = 96 JOD
1 x LED screen 3x2 m (per day) = 350 JOD
Delivery within Amman: 40 JOD. Setup and teardown charged separately at 15 JOD/hour.
Prices exclude 16% sales tax.
Deposit: 30% of total, non-refundable.
Cancellation: no refund within 14 days of the event.
Customer is liable for any damage at full replacement cost.`;

@Component({
  selector: 'app-quote-analyzer',
  imports: [FormsModule, RouterLink, QuoteInsight, UiPageHeader],
  template: `
    <div class="adv-page stack-6">
      <ui-page-header title="Contract & quote analyzer" description="Paste or photograph supplier quotes, rental agreements or service contracts. The AI pulls out prices and terms, spots hidden costs and risky clauses, and compares up to four offers.">
        <span headerMeta class="eyebrow">AI · Brief feature 18</span>
      </ui-page-header>

      <div class="doc-grid">
        @for (d of docs(); track $index; let i = $index) {
          <section class="card stack-3">
            <div class="row spread">
              <h2>Document {{ i + 1 }}</h2>
              @if (docs().length > 1) { <button type="button" class="btn btn-ghost btn-sm" (click)="remove(i)">Remove</button> }
            </div>
            <div class="field">
              <label [for]="'doc-name-' + i">Name</label>
              <input [id]="'doc-name-' + i" [(ngModel)]="d.name" [name]="'name' + i" maxlength="80" placeholder="Supplier A quote" />
            </div>
            <div class="field">
              <label [for]="'doc-text-' + i">Paste the text</label>
              <textarea [id]="'doc-text-' + i" rows="8" [(ngModel)]="d.text" [name]="'text' + i" maxlength="12000"></textarea>
            </div>
            <div class="field">
              <label [for]="'doc-file-' + i">…or upload a photo or text file</label>
              <input [id]="'doc-file-' + i" type="file" accept="image/png,image/jpeg,image/webp,text/plain" (change)="pick(i, $event)" />
              @if (d.fileName) { <p class="field-help">{{ d.fileName }} attached</p> }
            </div>
          </section>
        }
      </div>
      <div class="row">
        <button type="button" class="btn btn-secondary btn-sm" (click)="add()" [disabled]="docs().length >= 4">Add a document</button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="example()">Try an example quote</button>
      </div>
      <div class="field">
        <label for="ctx">Your event (optional, improves the recommendation)</label>
        <input id="ctx" [(ngModel)]="context" maxlength="600" placeholder="Wedding, 120 guests, Amman, 2026-12-28, budget 1500 JOD" />
      </div>
      @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      <div><button type="button" class="btn btn-primary" (click)="analyse()">Analyse</button></div>

      @if (ready().length) {
        <app-quote-insight #insight [offers]="ready()" [context]="context" heading="Analysis" [showButton]="false" />
        <section class="card stack-2">
          <h2>Next step</h2>
          <p class="body-muted">Want suppliers to compete for your event? Send one request to several of them and compare their offers here.</p>
          <div class="row">
            <a routerLink="/rfqs/new" class="btn btn-dark btn-sm">Request quotes from suppliers</a>
            <a routerLink="/contracts" class="btn btn-secondary btn-sm">My contracts</a>
          </div>
        </section>
      }
    </div>
  `,
  styleUrl: '../advanced/advanced.css',
  styles: `.doc-grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }`,
})
export class QuoteAnalyzerPage {
  protected readonly docs = signal<DocForm[]>([blank(1), blank(2)]);
  protected readonly ready = signal<QuoteDocument[]>([]);
  protected readonly error = signal('');
  protected context = '';
  private readonly insight = viewChild<QuoteInsight>('insight');

  protected add(): void {
    this.docs.update((d) => (d.length < 4 ? [...d, blank(d.length + 1)] : d));
  }

  protected remove(i: number): void {
    this.docs.update((d) => d.filter((_, j) => j !== i));
  }

  protected example(): void {
    this.docs.update((d) => d.map((doc, i) => (i === 0 ? { ...doc, name: 'Royal Events quote', text: EXAMPLE } : doc)));
  }

  protected async pick(i: number, event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.error.set('');
    try {
      if (file.type === 'text/plain') {
        if (file.size > 200_000) throw new Error('The text file is too large (max 200 KB).');
        const content = (await file.text()).slice(0, 12_000);
        this.docs.update((d) => d.map((doc, j) => (j === i ? { ...doc, text: content, fileName: file.name, image: '' } : doc)));
      } else {
        const image = await imageFileToDataUrl(file, 2000);
        this.docs.update((d) => d.map((doc, j) => (j === i ? { ...doc, image, fileName: file.name } : doc)));
      }
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  protected async analyse(): Promise<void> {
    this.error.set('');
    const filled = this.docs().filter((d) => d.text.trim() || d.image);
    if (!filled.length) {
      this.error.set('Paste the text of at least one quote or contract, or upload a photo of it.');
      return;
    }
    const names = filled.map((d) => d.name.trim());
    if (names.some((n) => !n)) {
      this.error.set('Give every document a name.');
      return;
    }
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
      this.error.set('Give each document a different name.');
      return;
    }
    this.ready.set(filled.map((d) => ({ name: d.name.trim(), text: d.text.trim() || undefined, image: d.image || undefined })));
    // Wait for the panel to render with the new documents, then run it.
    await Promise.resolve();
    setTimeout(() => void this.insight()?.run());
  }
}

function blank(n: number): DocForm {
  return { name: `Offer ${n}`, text: '', image: '', fileName: '' };
}
