import { UiPageHeader } from '../../../../shared/ui';
// Brief 25: Event Management Dashboard. Agent A.
// One event at a glance: readiness checklist, linked rentals, bookings and orders, budget, and AI next steps.
import { Component, inject, input, signal, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { EventsNav, jod, type EventSnapshot, type NextStep } from './events-nav';

interface DashboardItem {
  kind: string;
  label: string;
  dates: string;
  status: string;
  amount: number;
  link: string;
}

interface DashboardResult {
  events: { id: string; name: string; date: string | null }[];
  selected: (EventSnapshot & { summary: string; steps: NextStep[]; items: DashboardItem[] }) | null;
}

@Component({
  selector: 'app-event-dashboard',
  imports: [FormsModule, RouterLink, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      @if (!embedded()) {
      <ui-page-header title="Event dashboard" description="One event at a glance: readiness, bookings, rentals, budget and what to do next.">
        <span headerMeta class="eyebrow">My events · Brief feature 25</span>
      </ui-page-header>
      <app-events-nav current="ai/events" />
      }

      @if (signedIn() === false) {
        <div class="card ai-result stack-3">
          <p>Log in to see your events.</p>
          <p><a class="btn btn-primary" routerLink="/login" [queryParams]="{ returnUrl: '/ai/events' }">Log in</a></p>
        </div>
      } @else if (busy() && !result()) {
        <p class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>Loading your events and asking the AI for next steps…</p>
      } @else if (error()) {
        <div class="alert alert-danger" role="alert"><p>{{ error() }}</p><button class="btn btn-outline btn-sm" type="button" (click)="load()">Retry</button></div>
      } @else if (result(); as r) {
        @if (!r.events.length) {
          <div class="card ai-result stack-3">
            <p>You have no events yet.</p>
            <p><a class="btn btn-primary" routerLink="/events/create">Create an event</a></p>
          </div>
        } @else {
          @if (!requestedEventId()) {
          <div class="field">
            <label for="event">Event</label>
            <select id="event" name="event" [ngModel]="eventId()" (ngModelChange)="pick($event)" [disabled]="busy()">
              @for (e of r.events; track e.id) {<option [value]="e.id">{{ e.name }}{{ e.date ? ' · ' + e.date : '' }}</option>}
            </select>
          </div>
          }
          @if (busy()) {<p class="ai-working" role="status">Updating…</p>}
          @if (r.selected; as s) {
            <div class="card ai-result stack-4">
              <h2>{{ s.name }}</h2>
              <dl class="ai-kv">
                <div><dt>Date</dt><dd>{{ s.date || 'Not set' }}</dd></div>
                <div><dt>Days to go</dt><dd>{{ s.daysToGo ?? '—' }}</dd></div>
                <div><dt>Guests</dt><dd>{{ s.guests }}</dd></div>
                <div><dt>Readiness</dt><dd>{{ s.readiness }}%</dd></div>
                <div><dt>Budget</dt><dd>{{ jod(s.budget) }}</dd></div>
                <div><dt>Spent so far</dt><dd>{{ jod(s.spent) }}</dd></div>
              </dl>
              @if (s.budget) {
                <div class="ai-bar" [class.over]="s.overBudget" role="img" [attr.aria-label]="'Spent ' + jod(s.spent) + ' of ' + jod(s.budget)">
                  <span [style.inline-size.%]="spentShare(s)"></span>
                </div>
                @if (s.overBudget) {<p class="field-error">Over budget by {{ jod(-(s.remaining ?? 0)) }}.</p>}
              }
              @if (s.summary) {<p>{{ s.summary }}</p>}
            </div>

            <div class="card ai-result stack-3">
              <h2>Readiness checklist</h2>
              <ul class="ai-list">
                @for (c of s.checklist; track c.key) {
                  <li>{{ c.done ? '✓' : '○' }} {{ c.label }} @if (!c.done) {<a [routerLink]="c.link">Fix this</a>}</li>
                }
              </ul>
            </div>

            @if (s.steps.length) {
              <div class="card ai-result stack-3">
                <h2>Next steps</h2>
                <ol class="stack-2">
                  @for (st of s.steps; track $index) {
                    <li><strong>{{ st.step }}</strong> {{ st.why }} @if (st.link) {<a [routerLink]="st.link">{{ st.linkLabel }}</a>}</li>
                  }
                </ol>
              </div>
            }

            <div class="card ai-result stack-3">
              <h2>Bookings, rentals and orders</h2>
              @if (s.items.length) {
                <table class="ai-table">
                  <thead><tr><th>What</th><th>When</th><th>Status</th><th>Amount</th></tr></thead>
                  <tbody>
                    @for (i of s.items; track $index) {
                      <tr><td><a [routerLink]="i.link">{{ i.label }}</a> <span class="body-meta">({{ i.kind }})</span></td><td>{{ i.dates }}</td><td>{{ i.status }}</td><td>{{ jod(i.amount) }}</td></tr>
                    }
                  </tbody>
                </table>
              } @else {
                <p>Nothing is booked for this event yet.</p>
              }
            </div>
          }
        }
      }
    </div>
  `,
})
export class EventDashboardPage implements OnInit {
  readonly embedded = input(false);
  readonly requestedEventId = input('');
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  protected readonly jod = jod;
  protected readonly signedIn = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<DashboardResult | null>(null);
  protected readonly eventId = signal('');
  private uid: string | null = null;

  ngOnInit(): void {
    this.eventId.set(this.requestedEventId() || this.route.snapshot.queryParamMap.get('id') || '');
    void this.start();
  }

  private async start() {
    this.uid = await this.actions.uid();
    this.signedIn.set(!!this.uid);
    if (this.uid) await this.load();
  }

  protected pick(id: string) {
    this.eventId.set(id);
    void this.load();
  }

  protected spentShare(s: EventSnapshot): number {
    return s.budget ? Math.min(100, Math.round((s.spent / s.budget) * 100)) : 0;
  }

  async load() {
    if (!this.uid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.events<DashboardResult>('event-dashboard', { customerId: this.uid, eventId: this.eventId() || undefined }));
      this.result.set(r);
      if (r.selected) this.eventId.set(r.selected.id);
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
