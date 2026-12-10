import { UiPageHeader } from '../../../../shared/ui';
// Brief 30: Post-Event Analytics & Performance Reports. Agent A.
// The organiser picks one of their saved events (or types one in) and enters what happened. With a saved event the
// plan, the recorded spend, each supplier's performance and the customer's notes come from the platform
// (post-event-facts); the server computes attendance, cost per guest, budget result and a score, and the model
// writes highlights, issues, lessons and actions for next time from those numbers.
import { Component, inject, signal, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { EventsApi } from '../../../../services/events-api';
import type { EventRecord } from '../../../../models/event';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { wholeNumber } from '../form-checks';
import { EventsNav, jod } from './events-nav';

interface SupplierPerformance {
  companyId: string;
  name: string;
  items: number;
  spent: number;
  fulfilled: number;
  declined: number;
  open: number;
  deliveryRejections: number;
  rating: number | null;
}

interface Facts {
  event: { id: string; name: string; type: string; guests: number | null; budget: number | null; date: string };
  recordedSpend: number;
  suppliers: SupplierPerformance[];
  notes: string[];
}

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
  suppliers?: SupplierPerformance[];
  notes?: string[];
  recordedSpend?: number | null;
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
        <span headerMeta class="eyebrow">My events</span>
      </ui-page-header>
      <app-events-nav current="ai/events/report" />

      <form class="card ai-result ai-form" (submit)="run($event)" novalidate>
        @if (events().length) {
          <div class="field wide">
            <label for="savedEvent">Report on one of my events</label>
            <select id="savedEvent" name="savedEvent" [ngModel]="eventId()" (ngModelChange)="choose($event)">
              <option value="">Type the figures in myself</option>
              @for (e of events(); track e.id) {<option [value]="e.id">{{ e.name || e.type }} · {{ e.date }}</option>}
            </select>
            @if (factsBusy()) {<p class="body-meta" role="status">Reading the event, its bookings, rentals and orders…</p>}
            @if (facts(); as fx) {
              <p class="body-meta">Plan filled in from your event. Recorded on Eventory for it: {{ jod(fx.recordedSpend) }} from {{ fx.suppliers.length }} supplier(s).</p>
            }
          </div>
        } @else if (signedIn() === false) {
          <p class="body-meta wide"><a routerLink="/login" [queryParams]="{ returnUrl: '/ai/events/report' }">Log in</a> to report on one of your saved events, or type the figures in below.</p>
        }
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
        @if (r.suppliers?.length) {
          <div class="card ai-result stack-3">
            <h2>Supplier performance</h2>
            <table class="ai-table">
              <thead><tr><th>Supplier</th><th>Records</th><th>Spent</th><th>Fulfilled</th><th>Declined</th><th>Still open</th><th>Delivery rejections</th><th>Your rating</th></tr></thead>
              <tbody>
                @for (s of r.suppliers; track s.companyId) {
                  <tr>
                    <td>{{ s.name }}</td><td>{{ s.items }}</td><td>{{ jod(s.spent) }}</td><td>{{ s.fulfilled }}</td>
                    <td>{{ s.declined }}</td><td>{{ s.open }}</td><td>{{ s.deliveryRejections }}</td>
                    <td>{{ s.rating === null ? 'Not reviewed' : s.rating + ' / 5' }}</td>
                  </tr>
                }
              </tbody>
            </table>
            @if (r.recordedSpend !== null && r.recordedSpend !== undefined) {<p class="body-meta">Recorded on Eventory for this event: {{ jod(r.recordedSpend) }}.</p>}
          </div>
        }
        @if (r.notes?.length) {
          <div class="card ai-result stack-2">
            <h2>Your notes and reviews</h2>
            <ul>@for (n of r.notes; track $index) {<li>{{ n }}</li>}</ul>
          </div>
        }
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
export class EventReportPage implements OnInit {
  private readonly api = inject(AiApiA);
  private readonly eventsApi = inject(EventsApi);
  private readonly actions = inject(AiActions);
  private uid: string | null = null;
  protected readonly signedIn = signal<boolean | null>(null);
  protected readonly events = signal<EventRecord[]>([]);
  protected readonly eventId = signal('');
  protected readonly facts = signal<Facts | null>(null);
  protected readonly factsBusy = signal(false);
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

  async ngOnInit() {
    this.uid = await this.actions.uid();
    this.signedIn.set(!!this.uid);
    if (!this.uid) return;
    try {
      const list = await this.eventsApi.list(this.uid);
      this.events.set([...list].sort((a, b) => String(b.date).localeCompare(String(a.date))));
    } catch {
      /* no saved events: the form still works by hand */
    }
  }

  /** Fills the plan from a saved event and reads its recorded spend, suppliers and notes. */
  protected async choose(id: string) {
    this.eventId.set(id);
    this.facts.set(null);
    this.error.set('');
    if (!id || !this.uid) return;
    this.factsBusy.set(true);
    try {
      const facts = await firstValueFrom(this.api.events<Facts>('post-event-facts', { customerId: this.uid, eventId: id }));
      this.facts.set(facts);
      this.f.type = facts.event.type || this.f.type;
      this.f.guests = facts.event.guests ?? this.f.guests;
      this.f.budget = facts.event.budget ?? this.f.budget;
      this.f.date = facts.event.date || this.f.date;
      if (this.f.spend === null && facts.recordedSpend > 0) this.f.spend = facts.recordedSpend;
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.factsBusy.set(false);
    }
  }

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
            ...(this.eventId() && this.uid ? { eventId: this.eventId(), customerId: this.uid } : {}),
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
