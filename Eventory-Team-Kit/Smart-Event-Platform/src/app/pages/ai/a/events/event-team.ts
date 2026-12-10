import { UiPageHeader } from '../../../../shared/ui';
// Brief 26: Event Collaboration & Team Management. Agent A, shared storage by Agent B (2026-12-11).
// The organiser lists the team with roles, emails and permissions; the AI splits the preparation into tasks
// with owners, due dates and priorities. The plan is one shared record in MockAPI (`/advanced`, recordType
// `event-team`): everyone listed by email sees it when they sign in, and ticks sync between them.
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { EventRecord } from '../../../../models/event';
import { AiApiA } from '../../../../services/ai-api.a';
import { AuthService } from '../../../../services/auth';
import { EventsApi } from '../../../../services/events-api';
import { AdvancedStore } from '../../b/advanced/advanced-store';
import { todayIso, wholeNumber } from '../form-checks';
import {
  EMAIL,
  PERMISSIONS,
  accessTo,
  applyTick,
  canEdit,
  canTick,
  carryTicks,
  normalEmail,
  taskId,
  visiblePlans,
  type Access,
  type Permission,
  type Priority,
  type TeamMember,
  type TeamPlanRecord,
  type TeamTask,
} from './event-team-data';
import { EventsNav } from './events-nav';

interface Draft {
  eventId: string;
  name: string;
  type: string;
  guests: number | null;
  date: string;
  members: TeamMember[];
}

interface AiPlan {
  tasks: { task: string; owner: string; daysBefore: number; due?: string | null; priority: Priority }[];
  tips: string[];
}

const ROLES = ['lead', 'logistics', 'suppliers', 'guests', 'marketing', 'finance', 'tech', 'catering', 'other'];
const REFRESH_MS = 20_000;
const ACCESS_LABEL: Record<Access, string> = {
  owner: 'Organiser',
  editor: 'Editor',
  member: 'Member',
  viewer: 'Viewer',
  none: '',
};

@Component({
  selector: 'app-event-team',
  imports: [FormsModule, RouterLink, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Team plan" description="List your team, their roles and what each person may change. The AI splits the preparation so everyone has fair, clear tasks with due dates, and the whole team sees the same plan.">
        <span headerMeta class="eyebrow">My events</span>
      </ui-page-header>
      <app-events-nav current="ai/events/team" />

      @if (signedIn() === false) {
        <div class="card ai-result stack-3">
          <p>Log in to see your team plans and the plans you were added to.</p>
          <p><a class="btn btn-primary" routerLink="/login" [queryParams]="{ returnUrl: '/ai/events/team' }">Log in</a></p>
        </div>
      } @else if (signedIn()) {
        <section class="card ai-result stack-3" aria-labelledby="plans-title">
          <div class="ai-form-actions">
            <h2 id="plans-title">Your team plans</h2>
            <button class="btn btn-primary btn-sm" type="button" (click)="newPlan()">New team plan</button>
          </div>
          @if (loadError()) {<p class="field-error" role="alert">{{ loadError() }}</p>}
          @if (plans().length) {
            <ul class="ai-list">
              @for (p of plans(); track p.id) {
                <li class="ai-form-actions">
                  <button class="btn btn-sm" type="button" [class.btn-dark]="p.id === selectedId()" [class.btn-secondary]="p.id !== selectedId()"
                    [attr.aria-pressed]="p.id === selectedId()" (click)="open(p.id)">
                    {{ p.event.name || p.event.type }}{{ p.event.date ? ' · ' + p.event.date : '' }}
                  </button>
                  <span class="body-meta">{{ accessLabel(p) }} · {{ doneOf(p) }} of {{ p.tasks.length }} tasks done</span>
                </li>
              }
            </ul>
          } @else if (!loading()) {
            <p class="body-meta">No team plans yet. Start one, or ask the organiser to add your account email ({{ email() || 'your email' }}).</p>
          }
          <p class="body-meta">Shared with everyone listed by email. Changes from the team show up within 20 seconds.</p>
        </section>

        @if (draft(); as d) {
          <form class="card ai-result ai-form" (submit)="split($event)" novalidate>
            <h2 class="wide">{{ editingId() ? 'Edit the team' : 'New team plan' }}</h2>
            @if (myEvents().length && (!editingId() || access() === 'owner')) {
              <div class="field wide">
                <label for="event-pick">Fill in from one of your events (optional)</label>
                <select id="event-pick" name="eventPick" [ngModel]="d.eventId" (ngModelChange)="pickEvent($event)">
                  <option value="">Not linked to an event</option>
                  @for (e of myEvents(); track e.id) {<option [value]="e.id">{{ e.name }} · {{ e.date }}</option>}
                </select>
              </div>
            }
            <div class="field" [class.invalid]="errors()['type']">
              <label for="type">Event type</label>
              <input id="type" name="type" [(ngModel)]="d.type" maxlength="80" placeholder="Conference, wedding…" />
              <p class="field-error">{{ errors()['type'] }}</p>
            </div>
            <div class="field" [class.invalid]="errors()['guests']">
              <label for="guests">Guests</label>
              <input id="guests" name="guests" type="number" min="1" step="1" [(ngModel)]="d.guests" />
              <p class="field-error">{{ errors()['guests'] }}</p>
            </div>
            <div class="field" [class.invalid]="errors()['date']">
              <label for="date">Date (optional; gives real due dates)</label>
              <input id="date" name="date" type="date" [(ngModel)]="d.date" />
              <p class="field-error">{{ errors()['date'] }}</p>
            </div>

            <h2 class="wide">The team</h2>
            @for (m of d.members; track $index; let i = $index) {
              <div class="field" [class.invalid]="errors()['name' + i]">
                <label [for]="'name' + i">Name {{ i + 1 }}</label>
                <input [id]="'name' + i" [name]="'name' + i" [(ngModel)]="m.name" maxlength="60" />
                <p class="field-error">{{ errors()['name' + i] }}</p>
              </div>
              <div class="field" [class.invalid]="errors()['role' + i]">
                <label [for]="'role' + i">Role</label>
                <select [id]="'role' + i" [name]="'role' + i" [(ngModel)]="m.role">
                  <option value="">Choose…</option>
                  @for (r of roles; track r) {<option [value]="r">{{ r }}</option>}
                </select>
                <p class="field-error">{{ errors()['role' + i] }}</p>
              </div>
              <div class="field" [class.invalid]="errors()['email' + i]">
                <label [for]="'email' + i">Account email (to share the plan)</label>
                <input [id]="'email' + i" [name]="'email' + i" type="email" [(ngModel)]="m.email" maxlength="120" autocomplete="off" />
                <p class="field-error">{{ errors()['email' + i] }}</p>
              </div>
              <div class="field" [class.invalid]="errors()['permission' + i]">
                <label [for]="'perm' + i">Can</label>
                <select [id]="'perm' + i" [name]="'perm' + i" [(ngModel)]="m.permission">
                  @for (p of permissions; track p.value) {<option [value]="p.value">{{ p.label }}</option>}
                </select>
                <p class="field-error">{{ errors()['permission' + i] }}</p>
                @if (d.members.length > 1) {<button class="btn btn-ghost btn-sm" type="button" (click)="removeMember(i)">Remove {{ m.name || 'member ' + (i + 1) }}</button>}
              </div>
            }
            <div class="ai-form-actions">
              @if (d.members.length < 12) {<button class="btn btn-secondary btn-sm" type="button" (click)="addMember()">Add a member</button>}
              @if (errors()['members']) {<p class="field-error">{{ errors()['members'] }}</p>}
            </div>
            <div class="ai-form-actions">
              <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() === 'split' ? 'Splitting the work…' : editingId() ? 'Split the work again' : 'Split the work' }}</button>
              @if (editingId()) {<button class="btn btn-secondary" type="button" (click)="saveTeam()" [disabled]="!!busy()">{{ busy() === 'team' ? 'Saving…' : 'Save the team only' }}</button>}
              <button class="btn btn-ghost" type="button" (click)="cancelEdit()" [disabled]="!!busy()">Cancel</button>
              @if (busy() === 'split') {<span class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>This can take up to a minute.</span>}
            </div>
            @if (editingId()) {<p class="body-meta wide">Splitting again replaces the tasks; a task with the same text and owner keeps its tick.</p>}
            @if (error()) {<p class="field-error wide" role="alert">{{ error() }}</p>}
          </form>
        }

        @if (plan(); as p) {
          <div class="card ai-result stack-3">
            <div class="ai-form-actions">
              <h2>{{ p.event.name || p.event.type }}: {{ doneOf(p) }} of {{ p.tasks.length }} tasks done</h2>
              @if (canEditPlan() && !draft()) {<button class="btn btn-secondary btn-sm" type="button" (click)="editPlan()">Edit the team</button>}
            </div>
            <p class="body-meta">
              You're the {{ accessLabel(p).toLowerCase() }}.
              {{ access() === 'member' ? 'You can tick your own tasks.' : access() === 'viewer' ? 'You can follow the plan but not change it.' : 'You can tick any task and change the team.' }}
            </p>
            @if (tickError()) {<p class="field-error" role="alert">{{ tickError() }}</p>}
            <table class="ai-table">
              <thead><tr><th>Done</th><th>Task</th><th>Owner</th><th>Due</th><th>Priority</th></tr></thead>
              <tbody>
                @for (t of p.tasks; track t.id) {
                  <tr [style.opacity]="t.done ? 0.6 : 1">
                    <td><input type="checkbox" [attr.aria-label]="'Done: ' + t.task" [checked]="t.done" [disabled]="!tickable(t) || ticking() === t.id" (change)="tick(t, $any($event.target))" /></td>
                    <td>{{ t.task }}@if (t.done && t.doneBy) {<br /><span class="body-meta">Done by {{ t.doneBy }}</span>}</td>
                    <td>{{ t.owner }}</td>
                    <td>
                      {{ t.due ?? (t.daysBefore === 0 ? 'On the day' : t.daysBefore + ' days before') }}
                      @if (overdue(t)) {<br /><span class="badge badge-danger">Overdue: do it as soon as possible</span>}
                    </td>
                    <td>{{ t.priority }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="card ai-result stack-3">
            <h2>Per person</h2>
            <ul class="ai-list">
              @for (m of p.members; track m.name) {
                <li>
                  <strong>{{ m.name }}</strong> ({{ m.role }}, {{ permissionLabel(m.permission) }}): {{ countFor(p, m.name) }} task(s)
                  @if (m.email) {<a class="btn btn-secondary btn-sm" [href]="mailto(p, m)">Email {{ m.name }} their tasks</a>}
                </li>
              }
            </ul>
            @if (p.tips.length) {<h3>Working together</h3><ul>@for (tip of p.tips; track $index) {<li>{{ tip }}</li>}</ul>}
          </div>
        }
      }
    </div>
  `,
})
export class EventTeamPage {
  private readonly api = inject(AiApiA);
  private readonly auth = inject(AuthService);
  private readonly store = inject(AdvancedStore);
  private readonly eventsApi = inject(EventsApi);

  protected readonly roles = ROLES;
  protected readonly permissions = PERMISSIONS;
  protected readonly signedIn = signal<boolean | null>(null);
  protected readonly email = signal('');
  private uid: string | null = null;

  protected readonly plans = signal<TeamPlanRecord[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly plan = computed(() => this.plans().find((p) => p.id === this.selectedId()) ?? null);
  protected readonly access = computed<Access>(() => {
    const p = this.plan();
    return p ? accessTo(p, this.uid, this.email()) : 'none';
  });
  protected readonly canEditPlan = computed(() => canEdit(this.access()));
  protected readonly myEvents = signal<EventRecord[]>([]);

  protected readonly draft = signal<Draft | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly busy = signal<'' | 'split' | 'team'>('');
  protected readonly ticking = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly loadError = signal('');
  protected readonly tickError = signal('');

  constructor() {
    const refresh = () => {
      if (document.visibilityState === 'visible') void this.refresh();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    });
    void this.start();
  }

  private async start() {
    const user = await this.auth.ready().catch(() => null);
    this.uid = user?.uid ?? null;
    this.email.set(normalEmail(user?.email));
    this.signedIn.set(!!this.uid);
    if (!this.uid) return;
    this.loading.set(true);
    await this.refresh();
    this.loading.set(false);
    if (!this.selectedId() && this.plans().length) this.selectedId.set(this.plans()[0].id);
    if (!this.plans().length) this.newPlan();
    this.eventsApi.list(this.uid).then((list) => this.myEvents.set(list), () => this.myEvents.set([]));
  }

  /** Re-reads the plans. The edit form is never overwritten, so a half-typed change isn't lost. */
  private async refresh() {
    if (!this.uid || this.busy() || this.ticking()) return;
    try {
      const all = await firstValueFrom(this.store.list<TeamPlanRecord>('event-teams'));
      this.plans.set(visiblePlans(all, this.uid, this.email()));
      this.loadError.set('');
      if (this.selectedId() && !this.plan()) this.selectedId.set(this.plans()[0]?.id ?? null);
    } catch {
      this.loadError.set('The team plans could not be loaded. Retrying shortly.');
    }
  }

  protected open(id: string) {
    this.selectedId.set(id);
    this.cancelEdit();
    this.tickError.set('');
  }

  protected newPlan() {
    this.editingId.set(null);
    this.errors.set({});
    this.error.set('');
    this.draft.set({
      eventId: '',
      name: '',
      type: '',
      guests: null,
      date: '',
      members: [
        { name: '', role: 'lead', email: this.email(), permission: 'editor' },
        { name: '', role: '', email: '', permission: 'member' },
      ],
    });
  }

  protected editPlan() {
    const p = this.plan();
    if (!p || !this.canEditPlan()) return;
    this.editingId.set(p.id);
    this.errors.set({});
    this.error.set('');
    this.draft.set({
      eventId: p.eventId ?? '',
      name: p.event.name,
      type: p.event.type,
      guests: p.event.guests,
      date: p.event.date,
      members: p.members.map((m) => ({ ...m })),
    });
  }

  protected cancelEdit() {
    this.draft.set(null);
    this.editingId.set(null);
    this.errors.set({});
    this.error.set('');
  }

  protected pickEvent(id: string) {
    const d = this.draft();
    if (!d) return;
    const e = this.myEvents().find((x) => x.id === id);
    this.draft.set(
      e
        ? { ...d, eventId: e.id, name: e.name, type: e.type || d.type, guests: e.attendees || d.guests, date: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : d.date }
        : { ...d, eventId: '', name: '' },
    );
  }

  protected addMember() {
    this.draft.update((d) => (d ? { ...d, members: [...d.members, { name: '', role: '', email: '', permission: 'member' }] } : d));
  }

  protected removeMember(i: number) {
    this.draft.update((d) => (d ? { ...d, members: d.members.filter((_, j) => j !== i) } : d));
  }

  private check(d: Draft): Record<string, string> {
    const e: Record<string, string> = {};
    if (!d.type.trim()) e['type'] = 'Enter the event type.';
    if (!wholeNumber(d.guests, 1, 100_000)) e['guests'] = 'Enter a whole number between 1 and 100,000.';
    if (d.date && !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e['date'] = 'Choose a valid date.';
    const names = new Set<string>();
    const emails = new Set<string>();
    d.members.forEach((m, i) => {
      const name = m.name.trim();
      if (!name) e['name' + i] = 'Enter a name.';
      else if (names.has(name.toLowerCase())) e['name' + i] = 'Each member needs a different name.';
      names.add(name.toLowerCase());
      if (!ROLES.includes(m.role)) e['role' + i] = 'Choose a role.';
      const mail = normalEmail(m.email);
      if (mail && !EMAIL.test(mail)) e['email' + i] = 'Enter a valid email, or leave it empty.';
      else if (mail && emails.has(mail)) e['email' + i] = 'This email is already on the team.';
      if (mail) emails.add(mail);
      if (!PERMISSIONS.some((p) => p.value === m.permission)) e['permission' + i] = 'Choose what this person can do.';
    });
    if (!d.members.length) e['members'] = 'Add at least one team member.';
    return e;
  }

  private cleanMembers(d: Draft): TeamMember[] {
    return d.members.map((m) => ({ name: m.name.trim(), role: m.role, email: normalEmail(m.email), permission: m.permission as Permission }));
  }

  /** Runs the AI split, then creates the plan or replaces the tasks of the plan being edited. */
  async split(ev: Event) {
    ev.preventDefault();
    const d = this.draft();
    if (!d || !this.uid) return;
    const errors = this.check(d);
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    this.busy.set('split');
    this.error.set('');
    try {
      const members = this.cleanMembers(d);
      const event = { name: d.name.trim(), type: d.type.trim(), guests: d.guests!, date: d.date };
      const ai = await firstValueFrom(
        this.api.events<AiPlan>('team-plan', {
          event: { type: event.type, guests: event.guests, date: event.date || undefined },
          members: members.map((m) => ({ name: m.name, role: m.role, email: m.email || undefined })),
        }),
      );
      const fresh = (ai.tasks ?? []).map((t, i) => ({
        id: taskId(i),
        task: String(t.task),
        owner: String(t.owner),
        daysBefore: Number(t.daysBefore) || 0,
        due: t.due ?? null,
        priority: t.priority,
      }));
      const now = new Date().toISOString();
      const editing = this.editingId();
      let saved: TeamPlanRecord;
      if (editing) {
        const current = await firstValueFrom(this.store.get<TeamPlanRecord>('event-teams', editing));
        if (!current) throw new Error('This team plan no longer exists.');
        if (!canEdit(accessTo(current, this.uid, this.email()))) throw new Error('You can no longer change this team plan.');
        saved = await firstValueFrom(
          this.store.update<TeamPlanRecord>('event-teams', editing, {
            eventId: d.eventId || null, event, members, tasks: carryTicks(current.tasks, fresh), tips: ai.tips ?? [], updatedAt: now,
          }),
        );
      } else {
        saved = await firstValueFrom(
          this.store.create<TeamPlanRecord>('event-teams', {
            ownerId: this.uid, ownerEmail: this.email(), eventId: d.eventId || null, event, members,
            tasks: carryTicks([], fresh), tips: ai.tips ?? [], updatedAt: now,
          }),
        );
      }
      this.upsert(saved);
      this.cancelEdit();
    } catch (e) {
      // AI errors and the checks above carry readable messages; a failed MockAPI call is an HttpErrorResponse.
      this.error.set(e instanceof Error ? e.message : 'The team plan was not saved. Try again.');
    } finally {
      this.busy.set('');
    }
  }

  /** Saves the event details and the team without asking the AI again; tasks and ticks stay. */
  async saveTeam() {
    const d = this.draft();
    const id = this.editingId();
    if (!d || !id || !this.uid) return;
    const errors = this.check(d);
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    this.busy.set('team');
    this.error.set('');
    try {
      const current = await firstValueFrom(this.store.get<TeamPlanRecord>('event-teams', id));
      if (!current) throw new Error('This team plan no longer exists.');
      if (!canEdit(accessTo(current, this.uid, this.email()))) throw new Error('You can no longer change this team plan.');
      const saved = await firstValueFrom(
        this.store.update<TeamPlanRecord>('event-teams', id, {
          eventId: d.eventId || null,
          event: { name: d.name.trim(), type: d.type.trim(), guests: d.guests!, date: d.date },
          members: this.cleanMembers(d),
          updatedAt: new Date().toISOString(),
        }),
      );
      this.upsert(saved);
      this.cancelEdit();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'The team was not saved. Try again.');
    } finally {
      this.busy.set('');
    }
  }

  /** Re-reads the plan, changes only this task's tick, then saves (MockAPI has no transactions). */
  protected async tick(t: TeamTask, box: HTMLInputElement) {
    const done = box.checked;
    const p = this.plan();
    if (!p || !this.uid) return;
    this.ticking.set(t.id);
    this.tickError.set('');
    try {
      const fresh = await firstValueFrom(this.store.get<TeamPlanRecord>('event-teams', p.id));
      if (!fresh) throw new Error('This team plan no longer exists.');
      const freshTask = fresh.tasks.find((x) => x.id === t.id);
      if (!freshTask || !canTick(fresh, freshTask, this.uid, this.email())) {
        this.upsert(fresh);
        throw new Error(freshTask ? "You can't tick this task." : 'The tasks changed. Check the updated list.');
      }
      const tasks = applyTick(fresh, t.id, done, this.email() || 'the organiser', new Date().toISOString())!;
      this.upsert(await firstValueFrom(this.store.update<TeamPlanRecord>('event-teams', p.id, { tasks, updatedAt: new Date().toISOString() })));
    } catch (e) {
      this.tickError.set(e instanceof Error ? e.message : 'The tick was not saved. Try again.');
      box.checked = this.plan()?.tasks.find((x) => x.id === t.id)?.done ?? t.done; // show what is actually saved
    } finally {
      this.ticking.set(null);
    }
  }

  private upsert(saved: TeamPlanRecord) {
    this.plans.update((list) => visiblePlans([saved, ...list.filter((x) => x.id !== saved.id)], this.uid, this.email()));
    if (this.plans().some((x) => x.id === saved.id)) this.selectedId.set(saved.id);
  }

  /** The AI counts back from the event date, so a task can fall before today when the event is close. */
  protected overdue(t: TeamTask): boolean {
    return !t.done && !!t.due && t.due < todayIso();
  }

  protected tickable(t: TeamTask): boolean {
    const p = this.plan();
    return !!p && canTick(p, t, this.uid, this.email());
  }

  protected accessLabel(p: TeamPlanRecord): string {
    return ACCESS_LABEL[accessTo(p, this.uid, this.email())];
  }

  protected permissionLabel(p: Permission): string {
    return p === 'editor' ? 'editor' : p === 'member' ? 'member' : 'viewer';
  }

  protected doneOf(p: TeamPlanRecord): number {
    return p.tasks.filter((t) => t.done).length;
  }

  protected countFor(p: TeamPlanRecord, name: string) {
    return p.tasks.filter((t) => t.owner === name).length;
  }

  protected mailto(p: TeamPlanRecord, m: TeamMember): string {
    const tasks = p.tasks.filter((t) => t.owner === m.name);
    const label = p.event.name || p.event.type || 'event';
    const body = [
      `Hi ${m.name},`,
      '',
      `Your tasks for our ${label}${p.event.date ? ` on ${p.event.date}` : ''}:`,
      '',
      ...tasks.map((t) => `- ${t.task} (due ${t.due ?? `${t.daysBefore} days before`}, ${t.priority})`),
      '',
      `Sign in to Eventory with ${m.email} and open My events → Team plan to tick them off.`,
    ].join('\n');
    return `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Your tasks: ${label}`)}&body=${encodeURIComponent(body)}`;
  }
}
