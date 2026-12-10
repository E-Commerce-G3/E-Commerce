import { UiPageHeader } from '../../../../shared/ui';
// Brief 29: Supplier Performance & Quality Score. Agent A (taken over from B on 2026-12-09).
// The details of one supplier are the shared SupplierScoreCard (also on the company profile).
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { SupplierScoreCard, confidenceLabel, type SupplierRow } from './supplier-score-card';

@Component({
  selector: 'app-supplier-score',
  imports: [RouterLink, UiPageHeader, SupplierScoreCard],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Supplier scores" description="How reliable each supplier is, from real rentals, bookings, reviews and listings. Each score says how much data it rests on.">
        <span headerMeta class="eyebrow">AI</span>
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
                  <td><button class="btn btn-secondary btn-sm" type="button" (click)="open(r)">Details</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (selected(); as s) {
        <div class="card ai-result stack-4" id="details">
          <h2>{{ s.name }}</h2>
          <app-supplier-score-card [companyId]="s.id" [showImprovements]="true" />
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
  protected readonly rows = signal<SupplierRow[]>([]);
  protected readonly selected = signal<SupplierRow | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly confidenceLabel = confidenceLabel;

  constructor() {
    void this.load();
  }

  async load() {
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.supplierScore<{ suppliers: SupplierRow[] }>());
      this.rows.set(r.suppliers ?? []);
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected open(row: SupplierRow) {
    this.selected.set(row);
    setTimeout(() => document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
}
