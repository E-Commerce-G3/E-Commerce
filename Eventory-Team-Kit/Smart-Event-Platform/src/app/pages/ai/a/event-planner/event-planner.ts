import { UiPageHeader } from '../../../../shared/ui';
// Brief 1, 5, 13, 16, 17, 20, 21: the AI event planner. Agent A.
// One shared event form (or one of the customer's own events) and seven tools, one per route,
// so each brief feature has its own page and its own entry in the /ai hub.
import { KeyValuePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, signal, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { EventRecord } from '../../../../models/event';
import { AiError, imageFileToDataUrl } from '../../../../services/ai-api';
import { AiApiA, type PlannerEvent, type PlannerTool } from '../../../../services/ai-api.a';
import { AiActions } from '../../../../shared/ai/ai-actions';
import { AiCards } from '../../../../shared/ai/ai-cards';
import { isIsoDate } from '../form-checks';
import { FloorPlan } from './floor-plan';
import { EventsApi } from '../../../../services/events-api';
import { PLANNER_TOOLS } from './planner-tools';



interface Slot {
  start: string;
  end: string;
  title: string;
  type: string;
  speaker?: string;
}

@Component({
  selector: 'app-event-planner',
  imports: [FormsModule, RouterLink, AiCards, FloorPlan, KeyValuePipe, TitleCasePipe, UiPageHeader],
  styleUrl: '../../ai-page.css',
  templateUrl: './event-planner.html',
})
export class EventPlannerPage implements OnInit {
  private readonly api = inject(AiApiA);
  private readonly actions = inject(AiActions);
  private readonly eventsApi = inject(EventsApi);
  private readonly route = inject(ActivatedRoute);
  readonly embeddedTool = input<PlannerTool>();
  readonly sourceEvent = input<EventRecord>();
  readonly draft = input<PlannerEvent>();
  protected readonly tools = PLANNER_TOOLS;
  protected get current() {
    const tool = this.embeddedTool() ?? this.route.snapshot.data['tool'];
    return PLANNER_TOOLS.find((entry) => entry.tool === tool) ?? PLANNER_TOOLS[0];
  }

  // Shared event form
  protected event: PlannerEvent = { type: '', guests: 50 };
  protected readonly myEvents = signal<EventRecord[]>([]);
  protected selectedEventId = '';
  // Tool-specific inputs
  protected photo: string | null = null;
  protected photoName = '';
  protected startTime = '09:00';
  protected endTime = '17:00';
  protected sessions: number | null = 4;
  protected breaks: number | null = 2;
  protected speakers = '';
  protected length: number | null = 20;
  protected width: number | null = 15;
  protected requirements = 'stage, screen';

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly result = signal<any>(null);
  protected readonly slots = signal<Slot[]>([]);
  protected readonly saveNote = signal('');
  protected readonly canSave = computed(() => this.slots().length > 0 && !!this.selectedEventId);

  ngOnInit(): void {
    const entry = this.sourceEvent();
    if (entry) {
      this.myEvents.set([entry]);
      this.useEvent(entry.id);
    } else if (!this.draft()) {
      void this.loadMyEvents();
    }
  }

  private async loadMyEvents(): Promise<void> {
    const uid = await this.actions.uid();
    if (!uid) return;
    try {
      const events = await this.eventsApi.list(uid);
      this.myEvents.set(events);
      const requestedId = this.route.snapshot.queryParamMap.get('id');
      const selected = events.find((event) => event.id === requestedId);
      if (selected && this.selectedEventId === '') this.useEvent(selected.id);
    } catch {
      /* the form still works without the customer's events */
    }
  }

  protected useEvent(id: string): void {
    const e = this.myEvents().find((x) => x.id === id);
    this.selectedEventId = e?.id ?? '';
    if (!e) return;
    this.event = {
      ...this.event,
      name: e.name,
      type: e.type,
      guests: e.attendees,
      date: e.date,
      budget: e.budget,
      location: typeof e.location === 'string' ? e.location : '',
      needs: e.description,
    };
  }

  protected async pickPhoto(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    this.errors.update((e) => ({ ...e, photo: '' }));
    if (!file) return;
    try {
      this.photo = await imageFileToDataUrl(file);
      this.photoName = file.name;
    } catch (err) {
      this.photo = null;
      this.photoName = '';
      input.value = '';
      this.errors.update((e) => ({ ...e, photo: err instanceof Error ? err.message : 'That image could not be read.' }));
    }
  }

  private validate(): Record<string, string> {
    const e: Record<string, string> = {};
    const ev = this.event;
    if (!ev.type?.trim()) e['type'] = 'Enter the event type.';
    if (!Number.isInteger(ev.guests) || ev.guests < 1 || ev.guests > 100000) e['guests'] = 'Enter a whole number of guests from 1 to 100,000.';
    if (ev.date && !isIsoDate(ev.date)) e['date'] = 'Choose a valid date.';
    if (ev.budget !== undefined && ev.budget !== null && (typeof ev.budget !== 'number' || ev.budget < 0)) e['budget'] = 'Enter 0 JOD or more.';
    if (this.current.tool === 'budget' && !(Number(ev.budget) > 0)) e['budget'] = 'Enter your total budget in JOD.';
    if (ev.venueArea !== undefined && ev.venueArea !== null && !(Number(ev.venueArea) > 0)) e['venueArea'] = 'Enter the area in m² (more than 0).';
    if (this.current.tool === 'schedule') {
      if (!/^\d{2}:\d{2}$/.test(this.startTime)) e['startTime'] = 'Choose a start time.';
      if (!/^\d{2}:\d{2}$/.test(this.endTime)) e['endTime'] = 'Choose an end time.';
      else if (this.endTime <= this.startTime) e['endTime'] = 'The end time must be after the start time.';
      if (!Number.isInteger(this.sessions) || this.sessions! < 1 || this.sessions! > 30) e['sessions'] = 'Enter 1 to 30 sessions.';
      if (!Number.isInteger(this.breaks) || this.breaks! < 0 || this.breaks! > 10) e['breaks'] = 'Enter 0 to 10 breaks.';
    }
    if (this.current.tool === 'layout') {
      if (!(Number(this.length) >= 3 && Number(this.length) <= 300)) e['length'] = 'Enter a length from 3 to 300 m.';
      if (!(Number(this.width) >= 3 && Number(this.width) <= 300)) e['width'] = 'Enter a width from 3 to 300 m.';
    }
    return e;
  }

  protected async run(form: Event): Promise<void> {
    form.preventDefault();
    const draft = this.draft();
    if (draft) this.event = { ...draft };
    const e = this.validate();
    this.errors.set(e);
    if (Object.keys(e).length) return;
    this.busy.set(true);
    this.error.set('');
    this.saveNote.set('');
    const event: PlannerEvent = { ...this.event, type: this.event.type.trim() };
    for (const key of ['date', 'budget', 'venueArea', 'location', 'style', 'needs', 'name'] as const) {
      if ((event as any)[key] === '' || (event as any)[key] === null) delete (event as any)[key];
    }
    const extra: Record<string, unknown> = {};
    if (this.current.tool === 'designer' && this.photo) extra['photo'] = this.photo;
    if (this.current.tool === 'schedule') {
      Object.assign(extra, {
        startTime: this.startTime,
        endTime: this.endTime,
        sessions: this.sessions,
        breaks: this.breaks,
        speakers: this.speakers.split(',').map((s) => s.trim()).filter(Boolean),
      });
    }
    if (this.current.tool === 'layout') {
      Object.assign(extra, { length: this.length, width: this.width, requirements: this.requirements.split(',').map((s) => s.trim()).filter(Boolean) });
    }
    if (this.current.tool === 'risks' && this.selectedEventId) extra['eventId'] = this.selectedEventId;
    try {
      const result = await firstValueFrom(this.api.plan<any>(this.current.tool, event, extra));
      this.result.set(result);
      if (this.current.tool === 'schedule') this.slots.set(result.slots.map((s: Slot) => ({ ...s })));
    } catch (err) {
      this.error.set(err instanceof AiError ? err.message : 'The planner failed. Try again.');
    } finally {
      this.busy.set(false);
    }
  }

  // ---- Schedule editing (brief 13: "can be edited and saved within the event details") ----

  protected updateSlot(i: number, key: keyof Slot, value: string): void {
    this.slots.update((list) => list.map((s, j) => (j === i ? { ...s, [key]: value } : s)));
  }

  protected removeSlot(i: number): void {
    this.slots.update((list) => list.filter((_, j) => j !== i));
  }

  protected addSlot(): void {
    const last = this.slots().at(-1);
    this.slots.update((list) => [...list, { start: last?.end ?? '09:00', end: last?.end ?? '10:00', title: 'New item', type: 'other' }]);
  }

  protected scheduleProblems(): string[] {
    const problems: string[] = [];
    const list = this.slots();
    list.forEach((s, i) => {
      if (!/^\d{2}:\d{2}$/.test(s.start) || !/^\d{2}:\d{2}$/.test(s.end) || s.end <= s.start) problems.push(`Row ${i + 1}: the end time must be after the start time.`);
      if (!s.title.trim()) problems.push(`Row ${i + 1}: enter a title.`);
      if (i > 0 && s.start < list[i - 1].end) problems.push(`Row ${i + 1} overlaps the row before it.`);
    });
    return problems;
  }

  /** Saves the timetable into the event's description through Abdallah's EventsApi. */
  protected async saveSchedule(): Promise<void> {
    const problems = this.scheduleProblems();
    if (problems.length) {
      this.saveNote.set(problems[0]);
      return;
    }
    const event = this.myEvents().find((e) => e.id === this.selectedEventId);
    if (!event) return;
    const text = this.slots().map((s) => `${s.start}–${s.end} ${s.title}${s.speaker ? ` (${s.speaker})` : ''}`).join('\n');
    const base = (event.description ?? '').split('\n\nSchedule:\n')[0];
    try {
      await this.eventsApi.update(event.id, { description: `${base}\n\nSchedule:\n${text}` });
      this.saveNote.set(`Saved to "${event.name}".`);
    } catch {
      this.saveNote.set('The schedule was not saved. Try again.');
    }
  }

  protected level(value: string): string {
    return value === 'high' ? 'badge-danger' : value === 'medium' ? 'badge-warn' : 'badge-success';
  }
}
