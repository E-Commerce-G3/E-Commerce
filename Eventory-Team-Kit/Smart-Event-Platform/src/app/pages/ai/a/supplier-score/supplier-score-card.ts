// Supplier score (brief 29) as reusable parts: the card on the company profile and the supplier scores
// page, and the small badge next to a company's name on product details. The AI server computes the score
// from real records with fixed rules; only the card's summary and strengths are written by the AI.
import { ChangeDetectionStrategy, Component, Injectable, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, catchError, firstValueFrom, map, of, shareReplay } from 'rxjs';
import { AiApiA } from '../../../../services/ai-api.a';

export type ScoreConfidence = 'none' | 'low' | 'medium' | 'high';

export interface SupplierRow {
  id: string;
  name: string;
  inCompanies: boolean;
  score: number | null;
  confidence: ScoreConfidence;
  listings: number;
  rentals: number;
  reviews: number;
}

export interface SupplierDetail {
  id: string;
  name: string;
  inCompanies: boolean;
  score: number | null;
  confidence: ScoreConfidence;
  parts: { label: string; score: number; weight: number; basis: string }[];
  summary: string;
  strengths: string[];
  improvements: string[];
}

interface ScoreResponse {
  suppliers: SupplierRow[];
  selected: SupplierDetail | null;
}

export function confidenceLabel(c: ScoreConfidence): string {
  return c === 'none' ? 'No records yet' : c === 'low' ? 'Little data' : c === 'medium' ? 'Some data' : 'Plenty of data';
}

/** The score list is the same for every page, so it is fetched once a minute at most. */
@Injectable({ providedIn: 'root' })
export class SupplierScores {
  private readonly api = inject(AiApiA);
  private cached: { at: number; list$: Observable<SupplierRow[]> } | null = null;

  list(): Observable<SupplierRow[]> {
    if (!this.cached || Date.now() - this.cached.at > 60_000) {
      const list$ = this.api.supplierScore<ScoreResponse>().pipe(
        map((r) => r.suppliers ?? []),
        catchError(() => {
          this.cached = null;
          return of([] as SupplierRow[]);
        }),
        shareReplay(1),
      );
      this.cached = { at: Date.now(), list$ };
    }
    return this.cached.list$;
  }

  /** One supplier in detail, with the AI's summary (takes a few seconds). */
  detail(companyId: string): Promise<SupplierDetail | null> {
    return firstValueFrom(this.api.supplierScore<ScoreResponse>(companyId)).then((r) => r.selected);
  }
}

/** One company's score, how much data it rests on, and the reasons. */
@Component({
  selector: 'app-supplier-score-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state() === 'loading') {
      <p class="muted" role="status"><span class="spinner" aria-hidden="true"></span> Working out the score…</p>
    } @else if (state() === 'error') {
      <p class="muted">{{ error() }}</p>
    } @else if (detail(); as s) {
      <div class="head">
        <p class="score" [class.none]="s.score === null">
          @if (s.score === null) { No score yet } @else { <strong>{{ s.score }}</strong><span>/ 100</span> }
        </p>
        <span class="badge badge-muted">{{ confidence(s.confidence) }}</span>
      </div>
      @if (s.summary) { <p>{{ s.summary }}</p> }
      @if (s.parts.length) {
        <ul class="parts">
          @for (p of s.parts; track p.label) {
            <li>
              <span class="part-label">{{ p.label }}</span>
              <span class="bar" aria-hidden="true"><span [style.inline-size.%]="p.score"></span></span>
              <span class="part-score">{{ p.score }}</span>
              <span class="basis">{{ p.basis }}</span>
            </li>
          }
        </ul>
        <p class="muted small">Worked out from real rentals, bookings, reviews and listings. Parts with no data are left out.</p>
      }
      @if (s.strengths.length) {
        <div><h3>Strengths</h3><ul>@for (x of s.strengths; track $index) { <li>{{ x }}</li> }</ul></div>
      }
      @if (showImprovements() && s.improvements.length) {
        <div><h3>How the supplier can improve</h3><ul>@for (x of s.improvements; track $index) { <li>{{ x }}</li> }</ul></div>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-4); }
    p, h3, ul { margin: 0; }
    h3 { font-size: var(--text-base); margin-block-end: var(--space-2); }
    ul { padding-inline-start: 1.2em; display: grid; gap: var(--space-1); }
    .muted { color: var(--muted); display: inline-flex; align-items: center; gap: var(--space-2); }
    .small { font-size: var(--text-sm); }
    .head { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-3); }
    .score { display: flex; align-items: baseline; gap: var(--space-1); font-family: var(--font-display); }
    .score strong { font-size: 2.5rem; line-height: 1; color: var(--brand-crimson); }
    .score span { color: var(--muted); }
    .score.none { font-size: var(--text-lg); font-weight: 600; }
    .parts { list-style: none; padding: 0; gap: var(--space-3); }
    .parts li { display: grid; grid-template-columns: minmax(8rem, 12rem) 1fr 2.5rem; align-items: center; gap: var(--space-1) var(--space-3); }
    .part-label { font-weight: 600; font-size: var(--text-sm); }
    .part-score { text-align: end; font-variant-numeric: tabular-nums; font-weight: 600; }
    .basis { grid-column: 1 / -1; color: var(--muted); font-size: var(--text-sm); }
    .bar { block-size: 6px; border-radius: var(--radius-pill); background: var(--border-soft); overflow: hidden; }
    .bar span { display: block; block-size: 100%; background: var(--brand-navy); }
    @media (max-width: 520px) { .parts li { grid-template-columns: 1fr 2.5rem; } .bar { grid-column: 1 / -1; grid-row: 2; } }
  `,
})
export class SupplierScoreCard {
  private readonly scores = inject(SupplierScores);
  readonly companyId = input.required<string>();
  /** The advice for the supplier itself; shown on the scores page, not to customers on a profile. */
  readonly showImprovements = input(false);

  protected readonly detail = signal<SupplierDetail | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal('');
  protected readonly confidence = confidenceLabel;
  private version = 0;

  constructor() {
    effect(() => void this.load(this.companyId()));
  }

  private async load(id: string): Promise<void> {
    const run = ++this.version;
    this.state.set('loading');
    this.detail.set(null);
    try {
      const detail = await this.scores.detail(id);
      if (run !== this.version) return;
      this.detail.set(detail);
      this.state.set('ready');
    } catch (e) {
      if (run !== this.version) return;
      const message = e instanceof Error ? e.message : '';
      this.error.set(/not found/i.test(message) ? 'This supplier has no records to score yet.' : 'The score could not be loaded right now.');
      this.state.set('error');
    }
  }
}

/** Small "Score 82/100" link next to a company's name. Shows nothing until a score exists. */
@Component({
  selector: 'app-supplier-score-badge',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (row(); as r) {
      @if (!link()) {
        <span class="pill" [title]="label(r.confidence)">Score {{ r.score }}<span>/100</span></span>
      } @else {
      <a class="score-badge" [routerLink]="['/companies', r.id]" [attr.aria-label]="'Supplier score ' + r.score + ' out of 100, ' + label(r.confidence)" [title]="label(r.confidence)">
        <span class="pill">Score {{ r.score }}<span>/100</span></span>
      </a>
      }
    }
  `,
  styles: `
    :host { display: inline-flex; vertical-align: middle; }
    .score-badge { display: inline-flex; align-items: center; min-block-size: 44px; text-decoration: none; }
    .pill {
      display: inline-flex; align-items: center; gap: 2px; min-block-size: 28px; padding-inline: var(--space-3);
      border-radius: var(--radius-pill); background: var(--brand-band); color: var(--brand-crimson);
      font-size: var(--text-sm); font-weight: 600; white-space: nowrap;
    }
    .pill span { color: var(--muted); font-weight: 500; }
    .score-badge:hover .pill { text-decoration: underline; }
    .score-badge:focus-visible { outline: none; }
    .score-badge:focus-visible .pill { outline: 2px solid var(--fg); outline-offset: 2px; }
  `,
})
export class SupplierScoreBadge {
  private readonly scores = inject(SupplierScores);
  readonly companyId = input.required<string>();
  /** False inside an element that already links to the company (a link can't sit inside a link). */
  readonly link = input(true);
  protected readonly row = signal<SupplierRow | null>(null);
  protected readonly label = confidenceLabel;

  constructor() {
    effect((onCleanup) => {
      const id = this.companyId();
      const sub = this.scores.list().subscribe((list) => {
        const row = list.find((r) => r.id === id && r.score !== null) ?? null;
        this.row.set(row);
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
}
