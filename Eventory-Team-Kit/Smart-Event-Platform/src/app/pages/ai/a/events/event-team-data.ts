// Brief 26: the shared team plan record (`/advanced`, recordType `event-team`) and the rules for who may
// change what. Pure functions, so the merge rules can be tested without the page.
// These checks run in the browser: MockAPI itself doesn't enforce them.
import type { StoredRecord } from '../../b/advanced/advanced-store';

export type Permission = 'editor' | 'member' | 'viewer';
export type Priority = 'high' | 'medium' | 'low';

export interface TeamMember {
  name: string;
  role: string;
  /** Lowercase. The member sees the plan when they sign in with this email. */
  email: string;
  permission: Permission;
}

export interface TeamTask {
  id: string;
  task: string;
  /** A member's name. */
  owner: string;
  daysBefore: number;
  due: string | null;
  priority: Priority;
  done: boolean;
  /** Email or name of whoever ticked it last. */
  doneBy: string | null;
  doneAt: string | null;
}

export interface TeamPlanRecord extends StoredRecord {
  ownerId: string;
  ownerEmail: string;
  eventId: string | null;
  event: { name: string; type: string; guests: number; date: string };
  members: TeamMember[];
  tasks: TeamTask[];
  tips: string[];
  updatedAt: string;
}

export const PERMISSIONS: { value: Permission; label: string }[] = [
  { value: 'editor', label: 'Editor: can change tasks and the team' },
  { value: 'member', label: 'Member: can tick their own tasks' },
  { value: 'viewer', label: 'Viewer: can only look' },
];

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

/** What the signed-in person may do with a plan: owner > editor > member > viewer > none. */
export type Access = 'owner' | Permission | 'none';

export function accessTo(plan: Pick<TeamPlanRecord, 'ownerId' | 'members'>, uid: string | null, email: string | null): Access {
  if (uid && plan.ownerId === uid) return 'owner';
  const mail = normalEmail(email);
  const me = mail ? plan.members.find((m) => normalEmail(m.email) === mail) : undefined;
  return me?.permission ?? 'none';
}

/** The member entry for the signed-in person, if they're on the team. */
export function memberFor(plan: Pick<TeamPlanRecord, 'members'>, email: string | null): TeamMember | null {
  const mail = normalEmail(email);
  return (mail && plan.members.find((m) => normalEmail(m.email) === mail)) || null;
}

export function canEdit(access: Access): boolean {
  return access === 'owner' || access === 'editor';
}

/** Owners and editors tick any task; members tick the tasks given to them. */
export function canTick(plan: TeamPlanRecord, task: TeamTask, uid: string | null, email: string | null): boolean {
  const access = accessTo(plan, uid, email);
  if (canEdit(access)) return true;
  return access === 'member' && memberFor(plan, email)?.name === task.owner;
}

/**
 * Sets one task's tick on the freshly read record. Only that task changes, so ticks other people saved
 * since this page last loaded are kept. Returns null when the task is gone (an editor re-split the work).
 */
export function applyTick(fresh: TeamPlanRecord, taskId: string, done: boolean, by: string, at: string): TeamTask[] | null {
  if (!fresh.tasks.some((t) => t.id === taskId)) return null;
  return fresh.tasks.map((t) =>
    t.id === taskId ? { ...t, done, doneBy: done ? by : null, doneAt: done ? at : null } : t,
  );
}

/**
 * New tasks from the AI for a plan that already exists: a task with the same text and owner keeps its tick.
 */
export function carryTicks(previous: TeamTask[], next: Omit<TeamTask, 'done' | 'doneBy' | 'doneAt'>[]): TeamTask[] {
  const key = (t: { task: string; owner: string }) => `${t.owner.trim().toLowerCase()}|${t.task.trim().toLowerCase()}`;
  const old = new Map(previous.map((t) => [key(t), t]));
  return next.map((t) => {
    const before = old.get(key(t));
    return { ...t, done: before?.done ?? false, doneBy: before?.doneBy ?? null, doneAt: before?.doneAt ?? null };
  });
}

export function taskId(index: number): string {
  return `${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Plans the person owns or is listed on, newest first. */
export function visiblePlans(plans: TeamPlanRecord[], uid: string | null, email: string | null): TeamPlanRecord[] {
  return plans
    .filter((p) => Array.isArray(p.members) && Array.isArray(p.tasks) && accessTo(p, uid, email) !== 'none')
    .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
}
