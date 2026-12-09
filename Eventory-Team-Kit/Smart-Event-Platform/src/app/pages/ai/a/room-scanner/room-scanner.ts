import { UiPageHeader } from '../../../../shared/ui';
// Brief 2: AI Room Scanner. Agent A (taken over from B on 2026-12-09).
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage, imageFileToDataUrl, type AiCard } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { AiCards } from '../../../../shared/ai/ai-cards';
import { wholeNumber } from '../form-checks';

interface ScanResult {
  roomType: string;
  size: { lengthM: number | null; widthM: number | null; ceilingM: number | null; areaM2: number | null; source: string; confidence: string };
  capacity: { style: string; guests: number }[];
  fitsGuests: string;
  features: string[];
  constraints: string[];
  layout: string;
  items: { keyword: string; quantity: number; why: string }[];
  tips: string[];
  cards: AiCard[];
}

@Component({
  selector: 'app-room-scanner',
  imports: [FormsModule, AiCards, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Room scanner" description="Upload a photo of your space. The AI estimates its size, how many guests fit in each seating style, what to watch out for, and the equipment to rent.">
        <span headerMeta class="eyebrow">AI · Brief feature 2</span>
      </ui-page-header>

      <form class="card ai-result ai-form" (submit)="run($event)" novalidate>
        <div class="field wide" [class.invalid]="errors()['photo']">
          <label for="photo">Photo of the room</label>
          <input id="photo" name="photo" type="file" accept="image/png,image/jpeg,image/webp" (change)="pick($event)" />
          @if (photoName()) {<p class="body-meta">{{ photoName() }}</p>}
          <p class="field-error">{{ errors()['photo'] }}</p>
        </div>
        @if (photo(); as src) {<img class="wide" [src]="src" alt="The room you uploaded" style="max-block-size: 260px; inline-size: auto; border-radius: var(--radius-md)" />}
        <div class="field" [class.invalid]="errors()['eventType']">
          <label for="eventType">Event type</label>
          <input id="eventType" name="eventType" [(ngModel)]="eventType" maxlength="80" placeholder="Conference, wedding…" />
          <p class="field-error">{{ errors()['eventType'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['guests']">
          <label for="guests">Guests</label>
          <input id="guests" name="guests" type="number" min="1" max="5000" step="1" [(ngModel)]="guests" />
          <p class="field-error">{{ errors()['guests'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['size']">
          <label for="lengthM">Length in metres (optional)</label>
          <input id="lengthM" name="lengthM" type="number" min="2" max="300" step="0.1" [(ngModel)]="lengthM" />
        </div>
        <div class="field" [class.invalid]="errors()['size']">
          <label for="widthM">Width in metres (optional)</label>
          <input id="widthM" name="widthM" type="number" min="2" max="300" step="0.1" [(ngModel)]="widthM" />
          <p class="field-error">{{ errors()['size'] }}</p>
        </div>
        <div class="ai-form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Scanning…' : 'Scan the room' }}</button>
          @if (busy()) {<span class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>The AI is looking at your photo. This can take up to a minute.</span>}
        </div>
        @if (error()) {<p class="field-error wide" role="alert">{{ error() }}</p>}
      </form>

      @if (result(); as r) {
        <div class="card ai-result stack-4">
          <h2>{{ r.roomType || 'Your room' }}</h2>
          <dl class="ai-kv">
            <div><dt>Size</dt><dd>{{ r.size.lengthM ?? '?' }} × {{ r.size.widthM ?? '?' }} m</dd></div>
            <div><dt>Area</dt><dd>{{ r.size.areaM2 === null ? '—' : r.size.areaM2 + ' m²' }}</dd></div>
            <div><dt>Ceiling</dt><dd>{{ r.size.ceilingM === null ? '—' : r.size.ceilingM + ' m' }}</dd></div>
            <div><dt>Size from</dt><dd>{{ r.size.source }} ({{ r.size.confidence }} confidence)</dd></div>
          </dl>
          <p><strong>{{ r.fitsGuests }}</strong></p>
          @if (r.capacity.length) {
            <table class="ai-table">
              <thead><tr><th>Seating style</th><th>Fits about</th></tr></thead>
              <tbody>@for (c of r.capacity; track c.style) {<tr><td>{{ c.style }}</td><td>{{ c.guests }} guests</td></tr>}</tbody>
            </table>
            <p class="body-meta">Capacity uses 80% of the floor, leaving room for aisles, a stage and exits. Measure the room to confirm.</p>
          }
        </div>
        <div class="ai-kv">
          @if (r.features.length) {<div class="card ai-result stack-2"><h2>What the AI sees</h2><ul>@for (x of r.features; track $index) {<li>{{ x }}</li>}</ul></div>}
          @if (r.constraints.length) {<div class="card ai-result stack-2"><h2>Watch out for</h2><ul>@for (x of r.constraints; track $index) {<li>{{ x }}</li>}</ul></div>}
        </div>
        @if (r.layout) {<div class="card ai-result stack-2"><h2>Suggested layout</h2><p>{{ r.layout }}</p>@if (r.tips.length) {<ul>@for (x of r.tips; track $index) {<li>{{ x }}</li>}</ul>}</div>}
        @if (r.items.length) {
          <div class="card ai-result stack-3">
            <h2>Equipment for this room</h2>
            <ul>@for (i of r.items; track $index) {<li>{{ i.quantity }} × {{ i.keyword }}: {{ i.why }}</li>}</ul>
            @if (r.cards.length) {<app-ai-cards [cards]="r.cards" />} @else {<p class="body-meta">None of these are in stock on Eventory right now.</p>}
          </div>
        }
      }
    </div>
  `,
})
export class RoomScannerPage {
  private readonly api = inject(AiApiA);
  protected readonly photo = signal<string | null>(null);
  protected readonly photoName = signal('');
  protected eventType = '';
  protected guests: number | null = null;
  protected lengthM: number | null = null;
  protected widthM: number | null = null;
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<ScanResult | null>(null);

  protected async pick(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.errors.update((e) => ({ ...e, photo: '' }));
    if (!file) return;
    try {
      this.photo.set(await imageFileToDataUrl(file));
      this.photoName.set(file.name);
    } catch (e) {
      this.photo.set(null);
      this.photoName.set('');
      this.errors.update((x) => ({ ...x, photo: aiErrorMessage(e) }));
    }
  }

  private check(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!this.photo()) e['photo'] = 'Upload a photo of the room.';
    if (!this.eventType.trim()) e['eventType'] = 'Enter the event type.';
    if (!wholeNumber(this.guests, 1, 5000)) e['guests'] = 'Enter a whole number between 1 and 5,000.';
    const okSize = (v: number | null) => v === null || (typeof v === 'number' && v >= 2 && v <= 300);
    if (!okSize(this.lengthM) || !okSize(this.widthM)) e['size'] = 'Enter metres between 2 and 300, or leave both empty.';
    else if ((this.lengthM === null) !== (this.widthM === null)) e['size'] = 'Enter both length and width, or neither.';
    return e;
  }

  async run(event: Event) {
    event.preventDefault();
    const errors = this.check();
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    this.busy.set(true);
    this.error.set('');
    this.result.set(null);
    try {
      this.result.set(
        await firstValueFrom(
          this.api.roomScan<ScanResult>({ photo: this.photo(), eventType: this.eventType.trim(), guests: this.guests, lengthM: this.lengthM ?? undefined, widthM: this.widthM ?? undefined }),
        ),
      );
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
