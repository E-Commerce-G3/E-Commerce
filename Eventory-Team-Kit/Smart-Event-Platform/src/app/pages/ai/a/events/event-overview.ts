import { UiPageHeader } from '../../../../shared/ui';
// Brief 27: Multi-Event Management. Agent A.
// Every event of the customer side by side: readiness, budget, clashes, totals, and which one needs attention first.
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { EventsNav, jod, type EventSnapshot } from './events-nav';

interface OverviewResult {
  events: EventSnapshot[];
  conflicts: { kind: string; events: string[]; detail: string }[];
  totals: { events: number; upcoming: number; budget: number; spent: number; guests: number; averageReadiness: number | null };
  summary: string;
  priorities: { eventId: string; eventName: string; action: string; link?: string; linkLabel?: string }[];
}

@Component({
  selector: 'app-event-overview',
  imports: [RouterLink, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="All my events" description="Every event side by side, with clashes, totals and which one needs you first.">
        <span headerMeta class="eyebrow">My events · Brief feature 27</span>
      </ui-page-header>
      <app-events-nav current="ai/events/all" />

      @if (signedIn() === false) {
        <div class="card ai-result stack-3">
          <p>Log in to see your events.</p>
          <p><a class="btn btn-primary" routerLink="/login" [queryParams]="{ returnUrl: '/ai/events/all' }">Log in</a></p>
        </div>
      } @else if (busy()) {
        <p class="ai-working" role="status">Comparing your events…</p>
      } @else if (error()) {
        <div class="alert alert-danger" role="alert"><p>{{ error() }}</p><button class="btn btn-outline btn-sm" type="button" (click)="load()">Retry</button></div>
      } @else if (result(); as r) {
        @if (!r.events.length) {
          <div class="card ai-result stack-3">
            <p>You have no events yet.</p>
            <p><a class="btn btn-primary" routerLink="/events/create">Create an event</a></p>
          </div>
        } @else {
          <dl class="ai-kv">
            <div><dt>Events</dt><dd>{{ r.totals.events }}</dd></div>
            <div><dt>Upcoming</dt><dd>{{ r.totals.upcoming }}</dd></div>
            <div><dt>Upcoming guests</dt><dd>{{ r.totals.guests }}</dd></div>
            <div><dt>Upcoming budget</dt><dd>{{ jod(r.totals.budget) }}</dd></div>
            <div><dt>Spent so far</dt><dd>{{ jod(r.totals.spent) }}</dd></div>
            <div><dt>Average readiness</dt><dd>{{ r.totals.averageReadiness === null ? '—' : r.totals.averageReadiness + '%' }}</dd></div>
          </dl>

          @if (r.summary || r.priorities.length) {
            <div class="card ai-result stack-3">
              <h2>What needs you first</h2>
              @if (r.summary) {<p>{{ r.summary }}</p>}
              <ol class="stack-2">
                @for (p of r.priorities; track $index) {
                  <li><strong>{{ p.eventName }}:</strong> {{ p.action }} @if (p.link) {<a [routerLink]="p.link">{{ p.linkLabel }}</a>}</li>
                }
              </ol>
            </div>
          }

          @if (r.conflicts.length) {
            <div class="card ai-result stack-3">
              <h2>Clashes</h2>
              <ul class="ai-list">
                @for (c of r.conflicts; track $index) {<li><strong>{{ c.kind }}:</strong> {{ c.detail }}</li>}
              </ul>
            </div>
          }

          <div class="card ai-result stack-3">
            <h2>Events</h2>
            <table class="ai-table">
              <thead><tr><th>Event</th><th>Date</th><th>Guests</th><th>Readiness</th><th>Budget</th><th>Spent</th></tr></thead>
              <tbody>
                @for (e of r.events; track e.id) {
                  <tr>
                    <td><a routerLink="/ai/events" [queryParams]="{ id: e.id }">{{ e.name }}</a> <span class="body-meta">({{ e.phase }})</span></td>
                    <td>{{ e.date || 'Not set' }}</td>
                    <td>{{ e.guests }}</td>
                    <td>{{ e.readiness }}%</td>
                    <td>{{ jod(e.budget) }}</td>
                    <td [class.field-error]="e.overBudget">{{ jod(e.spent) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </div>
  `,
})
export class EventOverviewPage {
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  protected readonly jod = jod;
  protected readonly signedIn = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<OverviewResult | null>(null);
  private uid: string | null = null;

  constructor() {
    void this.start();
  }

  private async start() {
    this.uid = await this.actions.uid();
    this.signedIn.set(!!this.uid);
    if (this.uid) await this.load();
  }

  async load() {
    if (!this.uid) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.result.set(await firstValueFrom(this.api.events<OverviewResult>('multi-event', { customerId: this.uid })));
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
