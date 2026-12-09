import { UiPageHeader } from '../../../../shared/ui';
// Brief 28: Real-Time Notifications & Alerts. Agent A.
// Reminders and warnings computed from the customer's own records (no model), refreshed every minute
// while the page is open. "Mark as read" is remembered in this browser.
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { EventsNav } from './events-nav';

interface Alert {
  id: string;
  level: 'urgent' | 'warning' | 'info';
  title: string;
  detail: string;
  link: string;
  date: string;
}

const REFRESH_MS = 60_000;

@Component({
  selector: 'app-event-alerts',
  imports: [RouterLink, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Alerts" description="Reminders and warnings from your own bookings, rentals and orders. This page checks again every minute.">
        <span headerMeta class="eyebrow">My events · Brief feature 28</span>
      </ui-page-header>
      <app-events-nav current="ai/events/alerts" />

      @if (signedIn() === false) {
        <div class="card ai-result stack-3">
          <p>Log in to see your alerts.</p>
          <p><a class="btn btn-primary" routerLink="/login" [queryParams]="{ returnUrl: '/ai/events/alerts' }">Log in</a></p>
        </div>
      } @else {
        <div class="ai-form-actions">
          <div class="ai-tabs" role="tablist" aria-label="Filter alerts">
            @for (f of filters; track f) {
              <button type="button" role="tab" [attr.aria-selected]="filter() === f" (click)="filter.set(f)">{{ f }}</button>
            }
          </div>
          <button class="btn btn-secondary btn-sm" type="button" (click)="load()" [disabled]="busy()">Check now</button>
          @if (unread() > 0) {<button class="btn btn-secondary btn-sm" type="button" (click)="markAll()">Mark all as read</button>}
          @if (checkedAt()) {<span class="body-meta">Checked at {{ checkedAt() }} · {{ unread() }} unread</span>}
        </div>
        @if (error()) {<p class="field-error" role="alert">{{ error() }}</p>}
        @if (busy() && !alerts().length) {<p class="ai-working" role="status">Checking your records…</p>}
        @if (!busy() && !error() && checkedAt() && !shown().length) {<p>No alerts here. You're all caught up.</p>}
        <ul class="ai-list" aria-live="polite">
          @for (a of shown(); track a.id) {
            <li class="card ai-result stack-2" [style.border-inline-start]="'4px solid ' + color(a.level)" [style.opacity]="isRead(a) ? 0.6 : 1">
              <p class="eyebrow">{{ a.level }} · {{ a.date }}</p>
              <h2>{{ a.title }}</h2>
              <p>{{ a.detail }}</p>
              <p class="ai-form-actions">
                <a class="btn btn-dark btn-sm" [routerLink]="a.link" (click)="markRead(a)">Open</a>
                @if (!isRead(a)) {<button class="btn btn-secondary btn-sm" type="button" (click)="markRead(a)">Mark as read</button>}
              </p>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class EventAlertsPage {
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  protected readonly filters = ['all', 'unread', 'urgent', 'warning', 'info'] as const;
  protected readonly filter = signal<(typeof this.filters)[number]>('all');
  protected readonly signedIn = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly alerts = signal<Alert[]>([]);
  protected readonly checkedAt = signal('');
  private readonly read = signal<Set<string>>(new Set());
  private uid: string | null = null;

  protected readonly unread = computed(() => this.alerts().filter((a) => !this.read().has(a.id)).length);
  protected readonly shown = computed(() => {
    const f = this.filter();
    return this.alerts().filter((a) => (f === 'all' ? true : f === 'unread' ? !this.read().has(a.id) : a.level === f));
  });

  constructor() {
    const timer = setInterval(() => void this.load(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    void this.start();
  }

  private get storageKey() {
    return `eventory.ai.alerts.read.${this.uid}`;
  }

  private async start() {
    this.uid = await this.actions.uid();
    this.signedIn.set(!!this.uid);
    if (!this.uid) return;
    try {
      this.read.set(new Set(JSON.parse(localStorage.getItem(this.storageKey) ?? '[]')));
    } catch {
      this.read.set(new Set());
    }
    await this.load();
  }

  async load() {
    if (!this.uid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.events<{ alerts: Alert[]; checkedAt: string }>('notifications', { customerId: this.uid }));
      this.alerts.set(r.alerts ?? []);
      this.checkedAt.set(new Date(r.checkedAt).toLocaleTimeString());
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected isRead(a: Alert) {
    return this.read().has(a.id);
  }

  protected markRead(a: Alert) {
    this.save(new Set([...this.read(), a.id]));
  }

  protected markAll() {
    this.save(new Set([...this.read(), ...this.alerts().map((a) => a.id)]));
  }

  private save(ids: Set<string>) {
    this.read.set(ids);
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...ids].slice(-500)));
    } catch {
      /* storage full or blocked: keep it for this visit only */
    }
  }

  protected color(level: Alert['level']) {
    return level === 'urgent' ? 'var(--danger)' : level === 'warning' ? 'var(--warn)' : 'var(--fg)';
  }
}
