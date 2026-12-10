import { UiEmptyState, UiIcon, UiPageHeader, UiSheet } from '../../../shared/ui';
import { CurrencyPipe } from '@angular/common';
import { EventDashboardPage } from '../../ai/a/events/event-dashboard';
import { Component, inject, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EventRecord } from '../../../models/event';
import { AuthService } from '../../../services/auth';
import { EventsApi } from '../../../services/events-api';
import { locationLabel } from '../../booking-flow/booking-rules';
import { todayIso } from '../../../services/rental-rules';

@Component({
  selector: 'app-my-events',
  imports: [RouterLink, CurrencyPipe, EventDashboardPage, UiPageHeader, UiIcon, UiSheet, UiEmptyState],
  templateUrl: './my-events.html',
  styleUrls: ['../events.css', './my-events.css'],
})
export class MyEvents implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsApi);
  protected readonly rows = signal<EventRecord[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly selected = signal<EventRecord | null>(null);
  protected readonly busy = signal(false);
  protected readonly locationLabel = locationLabel;

  ngOnInit(): void { void this.reload(); }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const user = await this.auth.ready();
      if (!user) throw new Error('Log in to view your events.');
      const rows = await this.events.list(user.uid);
      // Rework 2026-12-09: upcoming events first (soonest first), then past events (latest first).
      const today = todayIso();
      const upcoming = rows.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
      const past = rows.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
      this.rows.set([...upcoming, ...past]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not retrieve your events.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const event = this.selected();
    if (!event || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const user = await this.auth.ready();
      if (!user || !(await this.events.findForCustomer(event.id, user.uid))) {
        throw new Error('This event could not be found in your account.');
      }
      await this.events.remove(event.id);
      this.rows.update((rows) => rows.filter((entry) => entry.id !== event.id));
      this.selected.set(null);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not delete the event.');
    } finally {
      this.busy.set(false);
    }
  }
}
