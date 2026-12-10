// Brief 28: which alerts a customer has read, kept in MockAPI (`/advanced`, recordType `alert-state`) so it
// follows them across devices. One record per customer; if two tabs ever create one each, all are merged.
import type { StoredRecord } from '../../b/advanced/advanced-store';

export interface AlertStateRecord extends StoredRecord {
  customerId: string;
  readIds: string[];
  updatedAt: string;
}

export const MAX_READ_IDS = 500;

/** Every id read on any of the customer's records, oldest first, without repeats. */
export function mergeReadIds(...lists: readonly (readonly string[] | null | undefined)[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (const id of Array.isArray(list) ? list : []) {
      if (typeof id === 'string' && id && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

/**
 * At most `max` ids. Ids of the alerts on screen are always kept (otherwise a read alert would turn unread);
 * the rest keeps the most recently read.
 */
export function capReadIds(ids: readonly string[], current: ReadonlySet<string>, max = MAX_READ_IDS): string[] {
  if (ids.length <= max) return [...ids];
  const keep = ids.filter((id) => current.has(id)).slice(-max);
  const others = ids.filter((id) => !current.has(id));
  const room = Math.max(0, max - keep.length);
  const kept = new Set([...keep, ...(room ? others.slice(-room) : [])]);
  return ids.filter((id) => kept.has(id));
}

/** The record to write to: the oldest one, so every tab and device converges on the same record. */
export function primaryRecord(records: readonly AlertStateRecord[]): AlertStateRecord | null {
  return [...records].sort((a, b) => Number(a.id) - Number(b.id) || String(a.createdAt).localeCompare(String(b.createdAt)))[0] ?? null;
}
