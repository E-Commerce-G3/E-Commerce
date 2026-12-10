import { UiPageHeader } from '../../../../shared/ui';
// Brief 28: Real-Time Notifications & Alerts. Agent A.
// Reminders and warnings computed from the customer's own records (no model). The page asks again every
// 15 seconds while it is visible and as soon as the customer comes back to it (polling, not push).
// What was read is kept in MockAPI (`/advanced`, recordType `alert-state`, one record per customer), so it
// follows the customer to other devices, and is shared at once with their other tabs (BroadcastChannel).
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AdvancedStore } from '../../b/advanced/advanced-store';
import { AiApiA } from '../../../../services/ai-api.a';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { capReadIds, mergeReadIds, primaryRecord, type AlertStateRecord } from './alert-read-state';
import { EventsNav } from './events-nav';

interface Alert {
  id: string;
  level: 'urgent' | 'warning' | 'info';
  title: string;
  detail: string;
  link: string;
  date: string;
}

const REFRESH_MS = 15_000;
const CHANNEL = 'eventory.alerts.read';

@Component({
  selector: 'app-event-alerts',
  imports: [RouterLink, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Alerts" description="Reminders and warnings from your own bookings, rentals and orders. Updates every 15 seconds while this page is open, and as soon as you come back to it.">
        <span headerMeta class="eyebrow">My events</span>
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
          @if (checkedAt()) {<span class="body-meta">Checked at {{ checkedAt() }} · {{ unread() }} unread · read alerts sync to your other devices</span>}
        </div>
        @if (error()) {<p class="field-error" role="alert">{{ error() }}</p>}
        @if (saveError()) {<p class="field-error" role="alert">{{ saveError() }}</p>}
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
  private readonly store = inject(AdvancedStore);
  protected readonly filters = ['all', 'unread', 'urgent', 'warning', 'info'] as const;
  protected readonly filter = signal<(typeof this.filters)[number]>('all');
  protected readonly signedIn = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly alerts = signal<Alert[]>([]);
  protected readonly checkedAt = signal('');
  protected readonly saveError = signal('');
  private readonly read = signal<Set<string>>(new Set());
  private uid: string | null = null;

  protected readonly unread = computed(() => this.alerts().filter((a) => !this.read().has(a.id)).length);
  protected readonly shown = computed(() => {
    const f = this.filter();
    return this.alerts().filter((a) => (f === 'all' ? true : f === 'unread' ? !this.read().has(a.id) : a.level === f));
  });

  private readonly channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
  private saving: Promise<void> = Promise.resolve();

  constructor() {
    // Poll only while the tab is visible; check at once when the customer comes back to it.
    const visible = () => document.visibilityState === 'visible';
    const timer = setInterval(() => visible() && void this.load(), REFRESH_MS);
    const back = () => visible() && void this.load();
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    // Another tab of this browser marked alerts as read.
    const onMessage = (e: MessageEvent) => {
      if (e.data?.uid === this.uid && Array.isArray(e.data.readIds)) this.read.set(new Set(mergeReadIds([...this.read()], e.data.readIds)));
    };
    this.channel?.addEventListener('message', onMessage);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
      this.channel?.close();
    });
    void this.start();
  }

  private async start() {
    this.uid = await this.actions.uid();
    this.signedIn.set(!!this.uid);
    if (!this.uid) return;
    localStorage.removeItem(`eventory.ai.alerts.read.${this.uid}`); // the old per-browser list
    await this.load();
  }

  /** Every alert-state record of this customer (normally one). */
  private async readRecords(): Promise<AlertStateRecord[]> {
    return firstValueFrom(this.store.list<AlertStateRecord>('alert-states', { customerId: this.uid! }));
  }

  async load() {
    if (!this.uid || this.busy()) return;
    // Read state from other devices; a failed read keeps what this page already knows.
    this.readRecords().then(
      (records) => this.read.set(new Set(mergeReadIds([...this.read()], ...records.map((r) => r.readIds)))),
      () => undefined,
    );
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
    this.save([a.id]);
  }

  protected markAll() {
    this.save(this.alerts().map((a) => a.id));
  }

  /** Shows the change at once, then re-reads the record, merges and saves with PUT (one save at a time). */
  private save(newIds: string[]) {
    this.read.set(new Set(mergeReadIds([...this.read()], newIds)));
    this.saveError.set('');
    this.saving = this.saving.then(async () => {
      try {
        const records = await this.readRecords();
        const onScreen = new Set(this.alerts().map((a) => a.id));
        const readIds = capReadIds(mergeReadIds(...records.map((r) => r.readIds), [...this.read()], newIds), onScreen);
        const primary = primaryRecord(records);
        const updatedAt = new Date().toISOString();
        if (primary) await firstValueFrom(this.store.update<AlertStateRecord>('alert-states', primary.id, { readIds, updatedAt }));
        else await firstValueFrom(this.store.create<AlertStateRecord>('alert-states', { customerId: this.uid!, readIds, updatedAt }));
        this.read.set(new Set(readIds));
        this.channel?.postMessage({ uid: this.uid, readIds });
      } catch {
        this.saveError.set("Read alerts couldn't be saved to your account. They'll show as read on this page only.");
      }
    });
  }

  protected color(level: Alert['level']) {
    return level === 'urgent' ? 'var(--danger)' : level === 'warning' ? 'var(--warn)' : 'var(--fg)';
  }
}
