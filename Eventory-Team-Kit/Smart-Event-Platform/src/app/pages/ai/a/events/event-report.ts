import { UiPageHeader } from '../../../../shared/ui';
// Brief 30: Post-Event Analytics & Performance Reports. Agent A.
// The organiser enters what happened; the server computes attendance, cost per guest, budget result and a score,
// and the model writes highlights, issues, lessons and actions for next time from those numbers.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { wholeNumber } from '../form-checks';
import { EventsNav, jod } from './events-nav';

interface Report {
  metrics: {
    attendanceRate: number | null;
    costPerGuest: number | null;
    budgetVariance: number | null;
    budgetVariancePct: number | null;
    score: number;
    plannedGuests: number;
    actualGuests: number;
    budget: number | null;
    actualSpend: number;
    rating: number;
  };
  summary: string;
  highlights: string[];
  issues: string[];
  lessons: string[];
  nextTime: string[];
}

@Component({
  selector: 'app-event-report',
  imports: [FormsModule, RouterLink, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Post-event report" description="After the event, enter what happened. You get attendance, cost per guest, the budget result, a score, and lessons for next time.">
        <span headerMeta class="eyebrow">My events · Brief feature 30</span>
      </ui-page-header>
      <app-events-nav current="ai/events/report" />

      <form class="card ai-result ai-form" (submit)="run($event)" novalidate>
        <h2 class="wide">The plan</h2>
        <div class="field" [class.invalid]="errors()['type']">
          <label for="type">Event type</label>
          <input id="type" name="type" [(ngModel)]="f.type" maxlength="80" placeholder="Conference, wedding…" />
          <p class="field-error">{{ errors()['type'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['guests']">
          <label for="guests">Guests expected</label>
          <input id="guests" name="guests" type="number" min="1" step="1" [(ngModel)]="f.guests" />
          <p class="field-error">{{ errors()['guests'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['budget']">
          <label for="budget">Budget, JOD (optional)</label>
          <input id="budget" name="budget" type="number" min="0" step="1" [(ngModel)]="f.budget" />
          <p class="field-error">{{ errors()['budget'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['date']">
          <label for="date">Event date (optional)</label>
          <input id="date" name="date" type="date" [(ngModel)]="f.date" />
          <p class="field-error">{{ errors()['date'] }}</p>
        </div>

        <h2 class="wide">What happened</h2>
        <div class="field" [class.invalid]="errors()['actualGuests']">
          <label for="actualGuests">Guests who came</label>
          <input id="actualGuests" name="actualGuests" type="number" min="0" step="1" [(ngModel)]="f.actualGuests" />
          <p class="field-error">{{ errors()['actualGuests'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['spend']">
          <label for="spend">Total spent, JOD</label>
          <input id="spend" name="spend" type="number" min="0" step="1" [(ngModel)]="f.spend" />
          <p class="field-error">{{ errors()['spend'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['rating']">
          <label for="rating">Satisfaction (1 to 5)</label>
          <select id="rating" name="rating" [(ngModel)]="f.rating">
            <option [ngValue]="null">Choose…</option>
            @for (n of [5, 4, 3, 2, 1]; track n) {<option [ngValue]="n">{{ n }}</option>}
          </select>
          <p class="field-error">{{ errors()['rating'] }}</p>
        </div>
        <div class="field wide">
          <label for="wentWell">What went well (optional)</label>
          <textarea id="wentWell" name="wentWell" rows="2" maxlength="1000" [(ngModel)]="f.wentWell"></textarea>
        </div>
        <div class="field wide">
          <label for="wentWrong">What went wrong (optional)</label>
          <textarea id="wentWrong" name="wentWrong" rows="2" maxlength="1000" [(ngModel)]="f.wentWrong"></textarea>
        </div>
        <div class="ai-form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Writing the report…' : 'Write the report' }}</button>
          @if (busy()) {<span class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>This can take up to a minute.</span>}
        </div>
        @if (error()) {<p class="field-error wide" role="alert">{{ error() }}</p>}
      </form>

      @if (report(); as r) {
        <div class="card ai-result stack-4">
          <p class="eyebrow">Event score</p>
          <h2>{{ r.metrics.score }} / 100</h2>
          <dl class="ai-kv">
            <div><dt>Attendance</dt><dd>{{ r.metrics.actualGuests }} of {{ r.metrics.plannedGuests }}{{ r.metrics.attendanceRate === null ? '' : ' (' + r.metrics.attendanceRate + '%)' }}</dd></div>
            <div><dt>Cost per guest</dt><dd>{{ jod(r.metrics.costPerGuest) }}</dd></div>
            <div><dt>Spent</dt><dd>{{ jod(r.metrics.actualSpend) }}</dd></div>
            <div><dt>Against budget</dt><dd [class.field-error]="(r.metrics.budgetVariance ?? 0) > 0">{{ variance(r) }}</dd></div>
            <div><dt>Satisfaction</dt><dd>{{ r.metrics.rating }} / 5</dd></div>
          </dl>
          @if (r.summary) {<p>{{ r.summary }}</p>}
        </div>
        <div class="ai-kv">
          @if (r.highlights.length) {<div class="card ai-result stack-2"><h2>Highlights</h2><ul>@for (x of r.highlights; track $index) {<li>{{ x }}</li>}</ul></div>}
          @if (r.issues.length) {<div class="card ai-result stack-2"><h2>Issues</h2><ul>@for (x of r.issues; track $index) {<li>{{ x }}</li>}</ul></div>}
          @if (r.lessons.length) {<div class="card ai-result stack-2"><h2>Lessons</h2><ul>@for (x of r.lessons; track $index) {<li>{{ x }}</li>}</ul></div>}
        </div>
        @if (r.nextTime.length) {
          <div class="card ai-result stack-3">
            <h2>Next time</h2>
            <ol>@for (x of r.nextTime; track $index) {<li>{{ x }}</li>}</ol>
            <p class="ai-form-actions">
              <a class="btn btn-dark btn-sm" routerLink="/ai/plan/budget">Plan the next budget</a>
              <a class="btn btn-secondary btn-sm" routerLink="/events/create">Create the next event</a>
            </p>
          </div>
        }
      }
    </div>
  `,
})
export class EventReportPage {
  private readonly api = inject(AiApiA);
  protected readonly jod = jod;
  protected f = {
    type: '',
    guests: null as number | null,
    budget: null as number | null,
    date: '',
    actualGuests: null as number | null,
    spend: null as number | null,
    rating: null as number | null,
    wentWell: '',
    wentWrong: '',
  };
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly report = signal<Report | null>(null);

  protected variance(r: Report): string {
    const v = r.metrics.budgetVariance;
    if (v === null) return 'No budget given';
    if (v === 0) return 'On budget';
    return v > 0 ? `${jod(v)} over (${r.metrics.budgetVariancePct}%)` : `${jod(-v)} under (${-(r.metrics.budgetVariancePct ?? 0)}%)`;
  }

  private check(): Record<string, string> {
    const e: Record<string, string> = {};
    const f = this.f;
    if (!f.type.trim()) e['type'] = 'Enter the event type.';
    if (!wholeNumber(f.guests, 1, 100_000)) e['guests'] = 'Enter a whole number between 1 and 100,000.';
    if (f.budget !== null && !(typeof f.budget === 'number' && f.budget >= 0)) e['budget'] = 'Enter 0 or more, or leave it empty.';
    if (f.date && !/^\d{4}-\d{2}-\d{2}$/.test(f.date)) e['date'] = 'Choose a valid date.';
    if (!wholeNumber(f.actualGuests, 0, 100_000)) e['actualGuests'] = 'Enter a whole number between 0 and 100,000.';
    if (!(typeof f.spend === 'number' && f.spend >= 0)) e['spend'] = 'Enter what you spent, 0 or more.';
    if (!wholeNumber(f.rating, 1, 5)) e['rating'] = 'Choose a rating from 1 to 5.';
    return e;
  }

  async run(event: Event) {
    event.preventDefault();
    const errors = this.check();
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    const f = this.f;
    this.busy.set(true);
    this.error.set('');
    this.report.set(null);
    try {
      this.report.set(
        await firstValueFrom(
          this.api.events<Report>('post-event-report', {
            event: { type: f.type.trim(), guests: f.guests, budget: f.budget ?? undefined, date: f.date || undefined },
            actual: { guests: f.actualGuests, spend: f.spend, rating: f.rating, wentWell: f.wentWell.trim() || undefined, wentWrong: f.wentWrong.trim() || undefined },
          }),
        ),
      );
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
