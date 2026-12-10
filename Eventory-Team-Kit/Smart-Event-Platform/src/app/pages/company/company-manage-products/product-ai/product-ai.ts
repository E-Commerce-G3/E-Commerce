import { Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AiError, imageFileToDataUrl } from '../../../../services/ai-api';
import { AiApiB, type ImageAdvice, type SellerDraft } from '../../../../services/ai-api.b';
import { DEFAULT_OPTIONS, enhance, loadImage } from '../../../ai/b/enhancer/image-ops';

// AI helpers inside the Add/Edit product form (page 42). Owner: P4 — Saif.
// - Brief feature 9, Seller Assistant: a photo → a draft listing the company reviews in the form.
// - Brief feature 10, Image Enhancer: the AI picks the fixes, the edits run in the browser (canvas).
// Products store photo links, so the enhanced photo is downloaded and uploaded by the company.
@Component({
  selector: 'app-product-ai',
  template: `
    <details class="ai-panel" [open]="startOpen()" [attr.aria-busy]="!!busy()">
      <summary>Start from a photo: AI fills the form and improves the photo <span class="badge badge-info">AI</span></summary>
      <div class="ai-form">
        <div class="field ai-field wide" [class.invalid]="error()">
          <label for="ai-photo">Product photo</label>
          <input id="ai-photo" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)" />
        </div>
        <div class="field ai-field wide">
          <label for="ai-notes">Notes for the AI (optional)</label>
          <input id="ai-notes" #notes maxlength="300" placeholder="e.g. 10 units, white, for weddings" />
        </div>
        @if (photo()) {
          <img class="ai-photo" [src]="enhanced() || photo()" alt="Your product photo" />
        }
        <div class="ai-actions">
          <button type="button" class="btn btn-dark" [disabled]="!photo() || busy()" (click)="fill(notes.value)">
            {{ busy() === 'fill' ? 'Writing the listing…' : 'Fill the form from this photo' }}
          </button>
          <button type="button" class="btn btn-outline" [disabled]="!photo() || busy()" (click)="improve()">
            {{ busy() === 'improve' ? 'Reviewing the photo…' : 'Improve this photo' }}
          </button>
          @if (busy()) {
            <span class="loading-row" role="status"><span class="spinner"></span> This can take about 30 seconds.</span>
          }
        </div>
      </div>

      @if (error()) {
        <p class="alert alert-danger" role="alert">{{ error() }}</p>
      }
      @if (busy()) {
        <div class="skeleton ai-wait" aria-hidden="true"></div>
      }
      @if (filled(); as d) {
        <p class="alert alert-success" role="status">
          The AI filled in the name, description, category, offer type, condition, prices and
          specifications. Check them before you save. Add the quantity and photo links yourself.
        </p>
        @if (d.pricing.basis) {
          <p class="body-meta">How the prices were chosen: {{ d.pricing.basis }}</p>
        }
      }
      @if (advice(); as a) {
        <div class="ai-result" aria-live="polite">
          <p><strong>Photo quality: {{ a.quality }}.</strong> {{ a.issues.join('. ') }}</p>
          @if (a.tips.length) {
            <p class="body-meta">For your next photo: {{ a.tips.join(' · ') }}</p>
          }
          <p class="body-meta">The photo above shows the fixes. Products are saved with photo links: download it, upload it to your image host and add its link under "Photo links".</p>
          <div class="ai-actions">
            <a class="btn btn-dark" [href]="enhanced()" download="eventory-product.jpg">Download the improved photo</a>
            <button type="button" class="btn btn-outline" (click)="enhanced.set('')">Show the original</button>
          </div>
        </div>
      }
    </details>
  `,
  styleUrls: ['../../../saif-ai.css'],
  styles: `:host { display: block; margin-block-end: var(--space-4); } .ai-panel { margin-block-start: 0; border-color: var(--border); background: var(--surface-warm); } details.ai-panel > summary { font-weight: 600; }`,
})
export class ProductAi {
  /** A draft the form shows for review; nothing is saved until the company presses Save. */
  readonly draft = output<SellerDraft>();
  /** Open for a new product (start from a photo); closed when editing one. */
  readonly startOpen = input(false);

  private readonly ai = inject(AiApiB);
  protected readonly photo = signal('');
  protected readonly enhanced = signal('');
  protected readonly busy = signal<'' | 'fill' | 'improve'>('');
  protected readonly error = signal('');
  protected readonly filled = signal<SellerDraft | null>(null);
  protected readonly advice = signal<ImageAdvice | null>(null);

  protected async pick(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.error.set('');
    this.filled.set(null);
    this.advice.set(null);
    this.enhanced.set('');
    this.photo.set('');
    if (!file) return;
    try {
      // Checks the type (PNG, JPG, WebP) and size, and scales the photo down.
      this.photo.set(await imageFileToDataUrl(file, 1400));
    } catch (e) {
      this.error.set(e instanceof AiError ? e.message : 'This photo could not be read. Try another one.');
    }
  }

  protected async fill(notes: string): Promise<void> {
    await this.run('fill', async () => {
      const d = await firstValueFrom(this.ai.sellerAssistant({ image: this.photo(), notes: notes.trim() || undefined }));
      this.filled.set(d);
      this.draft.emit(d);
    });
  }

  protected async improve(): Promise<void> {
    await this.run('improve', async () => {
      const a = await firstValueFrom(this.ai.imageAdvice({ image: this.photo() }));
      const img = await loadImage(this.photo());
      this.enhanced.set(enhance(img, { ...DEFAULT_OPTIONS, ...a.edits, square: a.edits.crop }));
      this.advice.set(a);
    });
  }

  private async run(kind: 'fill' | 'improve', task: () => Promise<void>): Promise<void> {
    if (!this.photo()) {
      this.error.set('Choose a product photo first.');
      return;
    }
    this.busy.set(kind);
    this.error.set('');
    try {
      await task();
    } catch (e) {
      this.error.set(e instanceof AiError ? e.message : 'The AI request failed. Try again.');
    } finally {
      this.busy.set('');
    }
  }
}
