import { UiPageHeader } from '../../../../shared/ui';
// Brief 10 · AI Product Image Enhancer (company). The vision model reviews the photo and picks the
// edits; the edits run in the browser on a canvas (free, private, no extra service). The company
// adjusts the sliders, compares before/after and downloads the result. Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { imageFileToDataUrl } from '../../../../services/ai-api';
import { AiApiB, type ImageAdvice } from '../../../../services/ai-api.b';
import { DEFAULT_OPTIONS, enhance, loadImage, type EnhanceOptions } from './image-ops';

@Component({
  selector: 'app-image-enhancer',
  imports: [FormsModule, RouterLink, UiPageHeader],
  template: `
    <div class="adv-page stack-6">
      <ui-page-header title="Product image enhancer" description="Upload an equipment photo. The AI reviews it and picks the fixes: lighting, sharpness, a clean white background and cropping. The edits run in your browser; nothing is uploaded except the photo the AI reviews.">
        <span headerMeta class="eyebrow">AI · Brief feature 10</span>
      </ui-page-header>

      <section class="card stack-4">
        <div class="field">
          <label for="photo">Product photo</label>
          <input id="photo" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)" />
        </div>
        @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
        @if (original()) {
          <div class="row">
            <button type="button" class="btn btn-primary" (click)="askAi()" [disabled]="busy()">{{ busy() ? 'Reviewing… (up to 30 s)' : 'Let AI choose the fixes' }}</button>
            <button type="button" class="btn btn-ghost" (click)="reset()">Reset edits</button>
          </div>
        }
        @if (advice(); as a) {
          <div class="alert" [class.alert-success]="a.quality === 'good'" [class.alert-info]="a.quality !== 'good'" aria-live="polite">
            <p><strong>Photo quality: {{ a.quality }}.</strong> @for (i of a.issues; track i) { {{ i }}. }</p>
            @if (a.tips.length) { <p class="body-meta">For the next photo: @for (t of a.tips; track t) { {{ t }} · }</p> }
          </div>
        }
      </section>

      @if (original()) {
        <section class="card stack-4">
          <h2>Edits</h2>
          <div class="grid-2">
            <label class="check"><input type="checkbox" [(ngModel)]="opts.autoLevels" (ngModelChange)="render()" /> Auto levels (colour and contrast)</label>
            <label class="check"><input type="checkbox" [(ngModel)]="opts.whiteBackground" (ngModelChange)="render()" /> White background</label>
            <label class="check"><input type="checkbox" [(ngModel)]="opts.crop" (ngModelChange)="render()" /> Crop to the item</label>
            <label class="check"><input type="checkbox" [(ngModel)]="opts.square" (ngModelChange)="render()" /> Square image</label>
            <div class="field"><label for="br">Brightness ({{ opts.brightness }})</label><input id="br" type="range" min="-50" max="50" [(ngModel)]="opts.brightness" (change)="render()" /></div>
            <div class="field"><label for="sh">Sharpen ({{ opts.sharpen }})</label><input id="sh" type="range" min="0" max="100" [(ngModel)]="opts.sharpen" (change)="render()" /></div>
            @if (opts.whiteBackground || opts.crop) {
              <div class="field"><label for="tol">Background sensitivity ({{ opts.tolerance }})</label><input id="tol" type="range" min="5" max="80" [(ngModel)]="opts.tolerance" (change)="render()" />
                <p class="field-help">Raise it if background is left behind; lower it if parts of the item turn white.</p></div>
            }
          </div>
          <div class="compare">
            <figure><img [src]="original()" alt="Original photo" /><figcaption class="body-meta">Before</figcaption></figure>
            <figure><img [src]="result()" alt="Enhanced photo" /><figcaption class="body-meta">After</figcaption></figure>
          </div>
          <p class="body-meta">Works best on plain backgrounds. Busy scenes need a background-removal service (not connected yet).</p>
          <div class="row">
            <a class="btn btn-dark" [href]="result()" download="eventory-product.jpg">Download the enhanced image</a>
            <a routerLink="/company/ai/seller-assistant" class="btn btn-secondary">Create a listing (Seller assistant)</a>
            <a routerLink="/company/products" class="btn btn-ghost">Manage products</a>
          </div>
        </section>
      }
    </div>
  `,
  styleUrl: '../advanced/advanced.css',
  styles: `
    .compare { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
    figure { margin: 0; display: grid; gap: var(--space-2); }
    figure img { inline-size: 100%; border-radius: var(--radius-md); border: 1px solid var(--border-soft); background: var(--surface); }
    input[type='range'] { inline-size: 100%; }
  `,
})
export class ImageEnhancerPage {
  private readonly ai = inject(AiApiB);
  protected readonly original = signal('');
  protected readonly result = signal('');
  protected readonly advice = signal<ImageAdvice | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected opts: EnhanceOptions = { ...DEFAULT_OPTIONS };
  private img: HTMLImageElement | null = null;

  protected async pick(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.error.set('');
    this.advice.set(null);
    try {
      const url = await imageFileToDataUrl(file, 1600);
      this.img = await loadImage(url);
      this.original.set(url);
      this.opts = { ...DEFAULT_OPTIONS };
      this.render();
    } catch (e) {
      this.error.set((e as Error).message || 'That image could not be read.');
    }
  }

  protected render(): void {
    if (!this.img) return;
    this.result.set(enhance(this.img, { ...this.opts, brightness: Number(this.opts.brightness), sharpen: Number(this.opts.sharpen), tolerance: Number(this.opts.tolerance) }));
  }

  protected reset(): void {
    this.opts = { ...DEFAULT_OPTIONS, autoLevels: false, sharpen: 0 };
    this.render();
  }

  protected async askAi(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const a = await firstValueFrom(this.ai.imageAdvice({ image: this.original() }));
      this.advice.set(a);
      this.opts = { ...this.opts, ...a.edits, square: a.edits.crop };
      this.render();
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
