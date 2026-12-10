import { UiPageHeader } from '../../../../shared/ui';
// Brief 26: Event Collaboration & Team Management. Agent A.
// The organiser lists the team with roles; the AI splits the preparation into tasks with owners, due dates
// and priorities. Members can be emailed their own tasks. The plan is kept in this browser until the
// shared MockAPI project for teams is approved (see docs/ai-features-status.md).
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage } from '../../../../services/ai-api';
import { AiApiA } from '../../../../services/ai-api.a';
import { wholeNumber } from '../form-checks';
import { EventsNav } from './events-nav';

interface Member {
  name: string;
  role: string;
  email: string;
}

interface Task {
  task: string;
  owner: string;
  daysBefore: number;
  due: string | null;
  priority: 'high' | 'medium' | 'low';
  done?: boolean;
}

interface TeamPlan {
  members: { name: string; role: string; email?: string }[];
  tasks: Task[];
  tips: string[];
}

const ROLES = ['lead', 'logistics', 'suppliers', 'guests', 'marketing', 'finance', 'tech', 'catering', 'other'];
const STORAGE_KEY = 'eventory.ai.team-plan';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

@Component({
  selector: 'app-event-team',
  imports: [FormsModule, EventsNav, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Team plan" description="List your team and their roles. The AI splits the preparation so everyone has fair, clear tasks with due dates.">
        <span headerMeta class="eyebrow">My events · Brief feature 26</span>
      </ui-page-header>
      <app-events-nav current="ai/events/team" />

      <form class="card ai-result ai-form" (submit)="run($event)" novalidate>
        <h2 class="wide">The event</h2>
        <div class="field" [class.invalid]="errors()['type']">
          <label for="type">Event type</label>
          <input id="type" name="type" [(ngModel)]="event.type" maxlength="80" placeholder="Conference, wedding…" />
          <p class="field-error">{{ errors()['type'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['guests']">
          <label for="guests">Guests</label>
          <input id="guests" name="guests" type="number" min="1" step="1" [(ngModel)]="event.guests" />
          <p class="field-error">{{ errors()['guests'] }}</p>
        </div>
        <div class="field" [class.invalid]="errors()['date']">
          <label for="date">Date (optional; gives real due dates)</label>
          <input id="date" name="date" type="date" [(ngModel)]="event.date" />
          <p class="field-error">{{ errors()['date'] }}</p>
        </div>

        <h2 class="wide">The team</h2>
        @for (m of members(); track $index; let i = $index) {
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
            <label [for]="'email' + i">Email (optional)</label>
            <input [id]="'email' + i" [name]="'email' + i" type="email" [(ngModel)]="m.email" maxlength="120" />
            <p class="field-error">{{ errors()['email' + i] }}</p>
          </div>
          <div class="field">
            <span class="body-meta">&nbsp;</span>
            @if (members().length > 1) {<button class="btn btn-secondary btn-sm" type="button" (click)="remove(i)">Remove {{ m.name || 'member ' + (i + 1) }}</button>}
          </div>
        }
        <div class="ai-form-actions">
          @if (members().length < 12) {<button class="btn btn-secondary btn-sm" type="button" (click)="add()">Add a member</button>}
          @if (errors()['members']) {<p class="field-error">{{ errors()['members'] }}</p>}
        </div>
        <div class="ai-form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Splitting the work…' : 'Split the work' }}</button>
          @if (busy()) {<span class="ai-working" role="status"><span class="spinner" aria-hidden="true"></span>This can take up to a minute.</span>}
        </div>
        @if (error()) {<p class="field-error wide" role="alert">{{ error() }}</p>}
      </form>

      @if (plan(); as p) {
        <div class="card ai-result stack-3">
          <h2>Tasks ({{ doneCount() }} of {{ p.tasks.length }} done)</h2>
          <p class="body-meta">Saved in this browser. Shared team storage needs the new MockAPI project, which isn't approved yet.</p>
          <table class="ai-table">
            <thead><tr><th>Done</th><th>Task</th><th>Owner</th><th>Due</th><th>Priority</th></tr></thead>
            <tbody>
              @for (t of p.tasks; track $index) {
                <tr [style.opacity]="t.done ? 0.6 : 1">
                  <td><input type="checkbox" [attr.aria-label]="'Done: ' + t.task" [checked]="!!t.done" (change)="toggle(t)" /></td>
                  <td>{{ t.task }}</td>
                  <td>{{ t.owner }}</td>
                  <td>{{ t.due ?? (t.daysBefore === 0 ? 'On the day' : t.daysBefore + ' days before') }}</td>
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
                <strong>{{ m.name }}</strong> ({{ m.role }}): {{ countFor(m.name) }} task(s)
                @if (m.email) {<a class="btn btn-secondary btn-sm" [href]="mailto(m)">Email {{ m.name }} their tasks</a>}
              </li>
            }
          </ul>
          @if (p.tips.length) {<h3>Working together</h3><ul>@for (tip of p.tips; track $index) {<li>{{ tip }}</li>}</ul>}
        </div>
      }
    </div>
  `,
})
export class EventTeamPage {
  private readonly api = inject(AiApiA);
  protected readonly roles = ROLES;
  protected event = { type: '', guests: null as number | null, date: '' };
  protected readonly members = signal<Member[]>([
    { name: '', role: 'lead', email: '' },
    { name: '', role: '', email: '' },
  ]);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly plan = signal<TeamPlan | null>(null);
  protected readonly doneCount = computed(() => (this.plan()?.tasks ?? []).filter((t) => t.done).length);

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (saved?.plan?.tasks) {
        this.plan.set(saved.plan);
        this.event = { ...this.event, ...saved.event };
        if (Array.isArray(saved.members) && saved.members.length) this.members.set(saved.members);
      }
    } catch {
      /* nothing saved */
    }
  }

  protected add() {
    this.members.update((m) => [...m, { name: '', role: '', email: '' }]);
  }

  protected remove(i: number) {
    this.members.update((m) => m.filter((_, j) => j !== i));
  }

  protected countFor(name: string) {
    return (this.plan()?.tasks ?? []).filter((t) => t.owner === name).length;
  }

  protected toggle(t: Task) {
    t.done = !t.done;
    this.plan.update((p) => (p ? { ...p, tasks: [...p.tasks] } : p));
    this.save();
  }

  protected mailto(m: { name: string; email?: string }): string {
    const tasks = (this.plan()?.tasks ?? []).filter((t) => t.owner === m.name);
    const body = [`Hi ${m.name},`, '', `Your tasks for our ${this.event.type || 'event'}${this.event.date ? ` on ${this.event.date}` : ''}:`, '', ...tasks.map((t) => `- ${t.task} (due ${t.due ?? `${t.daysBefore} days before`}, ${t.priority})`)].join('\n');
    return `mailto:${encodeURIComponent(m.email ?? '')}?subject=${encodeURIComponent(`Your tasks: ${this.event.type || 'event'}`)}&body=${encodeURIComponent(body)}`;
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ event: this.event, members: this.members(), plan: this.plan() }));
    } catch {
      /* storage blocked: keep it for this visit */
    }
  }

  private check(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!this.event.type.trim()) e['type'] = 'Enter the event type.';
    if (!wholeNumber(this.event.guests, 1, 100_000)) e['guests'] = 'Enter a whole number between 1 and 100,000.';
    if (this.event.date && !/^\d{4}-\d{2}-\d{2}$/.test(this.event.date)) e['date'] = 'Choose a valid date.';
    const seen = new Set<string>();
    this.members().forEach((m, i) => {
      const name = m.name.trim();
      if (!name) e['name' + i] = 'Enter a name.';
      else if (seen.has(name.toLowerCase())) e['name' + i] = 'Each member needs a different name.';
      seen.add(name.toLowerCase());
      if (!ROLES.includes(m.role)) e['role' + i] = 'Choose a role.';
      if (m.email.trim() && !EMAIL.test(m.email.trim())) e['email' + i] = 'Enter a valid email, or leave it empty.';
    });
    if (!this.members().length) e['members'] = 'Add at least one team member.';
    return e;
  }

  async run(ev: Event) {
    ev.preventDefault();
    const errors = this.check();
    this.errors.set(errors);
    if (Object.keys(errors).length) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const plan = await firstValueFrom(
        this.api.events<TeamPlan>('team-plan', {
          event: { type: this.event.type.trim(), guests: this.event.guests, date: this.event.date || undefined },
          members: this.members().map((m) => ({ name: m.name.trim(), role: m.role, email: m.email.trim() || undefined })),
        }),
      );
      this.plan.set(plan);
      this.save();
    } catch (e) {
      this.error.set(aiErrorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
