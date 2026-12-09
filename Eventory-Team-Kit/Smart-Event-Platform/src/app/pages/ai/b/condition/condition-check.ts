// Brief 11 · AI Equipment Condition Checker, as a reusable panel: upload a photo, get a suggested
// rating and the visible issues, then "Use this rating". Used on its own page, in digital contracts
// (24) and in equipment tracking (23). The company stays responsible for the real condition. Agent B.
import { Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { imageFileToDataUrl } from '../../../../services/ai-api';
import { AiApiB, type ConditionAnalysis } from '../../../../services/ai-api.b';
import { CONDITION_LABELS, type ConditionRating } from '../advanced/advanced-models';

export interface ConditionResult {
  rating: ConditionRating;
  summary: string;
  findings: string[];
}

@Component({
  selector: 'app-condition-check',
  template: `
    <div class="cc stack-3" aria-live="polite">
      <div class="row">
        <label class="btn btn-secondary btn-sm cc-upload">
          {{ busy() ? 'Checking… (up to 30 s)' : 'Check a photo with AI' }}
          <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" (change)="pick($event)" [disabled]="busy()" />
        </label>
        <span class="body-meta">AI suggests a rating from what's visible. You confirm the real condition.</span>
      </div>
      @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      @if (analysis(); as a) {
        <div class="cc-result">
          @if (photo()) { <img [src]="photo()" alt="Photo checked by AI" /> }
          <div class="stack-2">
            @if (!a.isEquipment) {
              <p class="alert alert-danger">This photo doesn't seem to show equipment. Upload a clear photo of the item.</p>
            } @else {
              <p>
                <span class="badge" [class.badge-success]="a.rating === 'new' || a.rating === 'good'" [class.badge-warn]="a.rating === 'fair' || a.rating === 'worn'" [class.badge-danger]="a.rating === 'damaged'">{{ labels[a.rating] }}</span>
                <span class="body-meta"> · {{ a.itemType }} · {{ a.confidence }} confidence</span>
              </p>
              <p>{{ a.summary }}</p>
              @if (a.findings.length) {
                <ul>@for (f of a.findings; track $index) { <li><strong>{{ f.severity }}</strong>: {{ f.issue }}@if (f.location) { ({{ f.location }}) }</li> }</ul>
              } @else {
                <p class="body-muted">No visible issues found.</p>
              }
              @if (a.photoQuality) { <p class="body-meta">Photo: {{ a.photoQuality }}</p> }
              @if (a.rentalAdvice) { <p class="body-meta">Advice: {{ a.rentalAdvice }}</p> }
              @if (showUse()) {
                <div><button type="button" class="btn btn-primary btn-sm" (click)="use(a)">Use this rating</button></div>
              }
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; }
    .cc-upload { cursor: pointer; }
    .cc-result { display: grid; gap: var(--space-4); grid-template-columns: minmax(120px, 200px) 1fr; align-items: start; }
    .cc-result img { inline-size: 100%; border-radius: var(--radius-md); object-fit: cover; }
    ul { margin: 0; padding-inline-start: var(--space-5); }
    p { margin: 0; }
    @media (max-width: 600px) { .cc-result { grid-template-columns: 1fr; } }
  `,
})
export class ConditionCheck {
  private readonly ai = inject(AiApiB);
  readonly productName = input('');
  readonly showUse = input(true);
  readonly result = output<ConditionResult>();
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly analysis = signal<ConditionAnalysis | null>(null);
  protected readonly photo = signal('');
  protected readonly labels = CONDITION_LABELS;

  protected async pick(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    this.error.set('');
    this.analysis.set(null);
    this.busy.set(true);
    try {
      const image = await imageFileToDataUrl(file, 1400);
      this.photo.set(image);
      this.analysis.set(await firstValueFrom(this.ai.conditionCheck({ image, productName: this.productName() || undefined })));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected use(a: ConditionAnalysis): void {
    this.result.emit({
      rating: a.rating,
      summary: `AI check (${a.confidence} confidence): ${a.summary}`,
      findings: a.findings.map((f) => `${f.severity}: ${f.issue}${f.location ? ` (${f.location})` : ''}`),
    });
  }
}
