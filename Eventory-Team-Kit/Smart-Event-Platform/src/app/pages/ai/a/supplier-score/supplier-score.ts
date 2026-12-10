import { UiPageHeader } from '../../../../shared/ui';
// Brief 29: Supplier Performance & Quality Score. Agent A (taken over from B on 2026-12-09).
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';

interface Row {
  id: string;
  name: string;
  inCompanies: boolean;
  score: number | null;
  confidence: 'none' | 'low' | 'medium' | 'high';
  listings: number;
  rentals: number;
  reviews: number;
}

interface Selected {
  id: string;
  name: string;
  inCompanies: boolean;
  score: number | null;
  confidence: Row['confidence'];
  parts: { label: string; score: number; weight: number; basis: string }[];
  summary: string;
  strengths: string[];
  improvements: string[];
}

@Component({
  selector: 'app-supplier-score',
  imports: [RouterLink, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Supplier scores" description="How reliable each supplier is, from real rentals, bookings, reviews and listings. Each score says how much data it rests on.">
        <span headerMeta class="eyebrow">AI · Brief feature 29</span>
      </ui-page-header>

      @if (error()) {<div class="alert alert-danger" role="alert"><p>{{ error() }}</p><button class="btn btn-outline btn-sm" type="button" (click)="load()">Retry</button></div>}
      @if (busy() && !rows().length) {<p class="ai-working" role="status">Scoring suppliers…</p>}

      @if (rows().length) {
        <div class="card ai-result stack-3">
          <table class="ai-table">
            <thead><tr><th>Supplier</th><th>Score</th><th>Data behind it</th><th>Listings</th><th></th></tr></thead>
            <tbody>
              @for (r of rows(); track r.id) {
                <tr>
                  <td>{{ r.name }}</td>
                  <td>{{ r.score === null ? 'No data yet' : r.score + ' / 100' }}</td>
                  <td>{{ confidenceLabel(r.confidence) }} ({{ r.rentals }} rentals, {{ r.reviews }} reviews)</td>
                  <td>{{ r.listings }}</td>
                  <td><button class="btn btn-secondary btn-sm" type="button" (click)="open(r.id)" [disabled]="busy()">Details</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (busy() && rows().length) {<p class="ai-working" role="status">Reviewing the supplier…</p>}
      @if (selected(); as s) {
        <div class="card ai-result stack-4" id="details">
          <p class="eyebrow">{{ confidenceLabel(s.confidence) }}</p>
          <h2>{{ s.name }}: {{ s.score === null ? 'no score yet' : s.score + ' / 100' }}</h2>
          @if (s.summary) {<p>{{ s.summary }}</p>}
          @if (s.parts.length) {
            <table class="ai-table">
              <thead><tr><th>Part</th><th>Score</th><th>Weight</th><th>Based on</th></tr></thead>
              <tbody>
                @for (p of s.parts; track p.label) {<tr><td>{{ p.label }}</td><td>{{ p.score }}</td><td>{{ p.weight }}%</td><td>{{ p.basis }}</td></tr>}
              </tbody>
            </table>
            <p class="body-meta">Parts with no data are left out, not counted as zero.</p>
          }
          @if (s.strengths.length) {<div class="stack-2"><h3>Strengths</h3><ul>@for (x of s.strengths; track $index) {<li>{{ x }}</li>}</ul></div>}
          @if (s.improvements.length) {<div class="stack-2"><h3>How the supplier can improve</h3><ul>@for (x of s.improvements; track $index) {<li>{{ x }}</li>}</ul></div>}
          <p class="ai-form-actions">
            @if (s.inCompanies) {<a class="btn btn-dark btn-sm" [routerLink]="'/companies/' + s.id">View the company</a>}
            <a class="btn btn-secondary btn-sm" routerLink="/products">Browse products</a>
            <a class="btn btn-secondary btn-sm" routerLink="/ai/compare">Compare offers</a>
          </p>
        </div>
      }
    </div>
  `,
})
export class SupplierScorePage {
  private readonly api = inject(AiApiA);
  protected readonly rows = signal<Row[]>([]);
  protected readonly selected = signal<Selected | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.load();
  }

  protected confidenceLabel(c: Row['confidence']) {
    return c === 'none' ? 'No records yet' : c === 'low' ? 'Little data' : c === 'medium' ? 'Some data' : 'Plenty of data';
  }

  async load() {
    await this.fetch();
  }

  protected async open(id: string) {
    await this.fetch(id);
    queueMicrotask(() => document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  private async fetch(id?: string) {
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.supplierScore<{ suppliers: Row[]; selected: Selected | null }>(id));
      this.rows.set(r.suppliers ?? []);
      if (id) this.selected.set(r.selected);
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
