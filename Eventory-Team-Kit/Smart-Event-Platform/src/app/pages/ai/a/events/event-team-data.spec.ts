import { describe, expect, it } from 'vitest';
import { accessTo, applyTick, canTick, carryTicks, visiblePlans, type TeamPlanRecord, type TeamTask } from './event-team-data';

const task = (id: string, owner: string, done = false): TeamTask => ({
  id, task: `Task ${id}`, owner, daysBefore: 3, due: null, priority: 'medium', done, doneBy: null, doneAt: null,
});

const plan = (tasks: TeamTask[]): TeamPlanRecord => ({
  id: '1',
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
  ownerId: 'owner-uid',
  ownerEmail: 'owner@example.com',
  eventId: null,
  event: { name: '', type: 'Wedding', guests: 80, date: '' },
  members: [
    { name: 'Sara', role: 'logistics', email: 'sara@example.com', permission: 'member' },
    { name: 'Omar', role: 'finance', email: 'omar@example.com', permission: 'editor' },
    { name: 'Lina', role: 'guests', email: 'lina@example.com', permission: 'viewer' },
  ],
  tasks,
  tips: [],
});

describe('team plan permissions', () => {
  const p = plan([task('a', 'Sara'), task('b', 'Omar')]);

  it('gives the owner, editors, members and viewers their own access', () => {
    expect(accessTo(p, 'owner-uid', null)).toBe('owner');
    expect(accessTo(p, 'x', 'OMAR@example.com ')).toBe('editor');
    expect(accessTo(p, 'x', 'sara@example.com')).toBe('member');
    expect(accessTo(p, 'x', 'lina@example.com')).toBe('viewer');
    expect(accessTo(p, 'x', 'stranger@example.com')).toBe('none');
  });

  it('lets members tick only their own tasks and viewers none', () => {
    expect(canTick(p, p.tasks[0], 'x', 'sara@example.com')).toBe(true);
    expect(canTick(p, p.tasks[1], 'x', 'sara@example.com')).toBe(false);
    expect(canTick(p, p.tasks[0], 'x', 'lina@example.com')).toBe(false);
    expect(canTick(p, p.tasks[1], 'x', 'omar@example.com')).toBe(true);
  });

  it('lists only the plans a person owns or is on', () => {
    const other = { ...plan([]), id: '2', ownerId: 'someone', members: [] };
    expect(visiblePlans([p, other], 'x', 'sara@example.com').map((r) => r.id)).toEqual(['1']);
    expect(visiblePlans([p, other], 'someone', null).map((r) => r.id)).toEqual(['2']);
  });
});

describe('saving ticks', () => {
  it('changes only the ticked task on the fresh record, keeping ticks saved by others', () => {
    // Someone else ticked task b after this page loaded.
    const fresh = plan([task('a', 'Sara'), task('b', 'Omar', true)]);
    const tasks = applyTick(fresh, 'a', true, 'sara@example.com', '2026-12-11T11:00:00.000Z')!;
    expect(tasks.map((t) => t.done)).toEqual([true, true]);
    expect(tasks[0].doneBy).toBe('sara@example.com');
    expect(tasks[1]).toBe(fresh.tasks[1]);
  });

  it('refuses a task that no longer exists', () => {
    expect(applyTick(plan([task('a', 'Sara')]), 'gone', true, 'x', 'now')).toBeNull();
  });

  it('keeps ticks for re-split tasks with the same text and owner', () => {
    const next = carryTicks([task('a', 'Sara', true)], [{ ...task('n1', 'Sara'), task: 'task A' }, task('n2', 'Omar')]);
    expect(next.map((t) => t.done)).toEqual([true, false]);
  });
});
