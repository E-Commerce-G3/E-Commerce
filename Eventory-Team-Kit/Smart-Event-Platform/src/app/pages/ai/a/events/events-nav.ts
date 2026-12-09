// Agent A: shared tabs and types for the event pages (brief 25, 26, 27, 28, 30).
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface EventPageInfo {
  path: string;
  brief: number;
  title: string;
  summary: string;
}

export const EVENT_PAGES: EventPageInfo[] = [
  { path: 'ai/events', brief: 25, title: 'Event dashboard', summary: 'One event at a glance: readiness checklist, bookings, rentals, budget and the next steps.' },
  { path: 'ai/events/all', brief: 27, title: 'All my events', summary: 'Every event side by side, with clashes, totals and which one needs you first.' },
  { path: 'ai/events/alerts', brief: 28, title: 'Alerts', summary: 'Reminders and warnings from your own bookings, rentals and orders.' },
  { path: 'ai/events/team', brief: 26, title: 'Team plan', summary: 'Split the preparation across your team, with owners, due dates and priorities.' },
  { path: 'ai/events/report', brief: 30, title: 'Post-event report', summary: 'After the event: attendance, cost per guest, budget result, lessons and what to do next time.' },
];

/** The tabs on top of every event page. */
@Component({
  selector: 'app-events-nav',
  imports: [RouterLink],
  template: `
    <nav class="ai-tabs" aria-label="Event tools">
      @for (p of pages; track p.path) {
        <a class="btn btn-secondary btn-sm" [class.btn-primary]="p.path === current()" [attr.aria-current]="p.path === current() ? 'page' : null" [routerLink]="'/' + p.path">{{ p.title }}</a>
      }
    </nav>
  `,
  styleUrl: '../../ai-page.css',
})
export class EventsNav {
  readonly current = input.required<string>();
  protected readonly pages = EVENT_PAGES;
}

export interface ChecklistItem {
  key: string;
  label: string;
  done: boolean;
  link: string;
}

export interface EventSnapshot {
  id: string;
  name: string;
  type: string;
  date: string | null;
  location: string;
  guests: number;
  daysToGo: number | null;
  phase: 'undated' | 'planning' | 'this week' | 'today' | 'past';
  budget: number | null;
  spent: number;
  remaining: number | null;
  overBudget: boolean;
  counts: { rentals: number; rentalsAroundDate: number; bookings: number; orders: number; pending: number };
  bookingTypes: string[];
  checklist: ChecklistItem[];
  readiness: number;
}

export interface NextStep {
  step: string;
  why: string;
  link?: string;
  linkLabel?: string;
}

export const jod = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v * 100) / 100} JOD`);
