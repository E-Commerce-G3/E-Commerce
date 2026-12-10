import { describe, expect, it } from 'vitest';
import { capReadIds, mergeReadIds, primaryRecord, type AlertStateRecord } from './alert-read-state';

describe('alert read state', () => {
  it('merges ids from every record and new reads without repeats', () => {
    expect(mergeReadIds(['a', 'b'], ['b', 'c'], undefined, ['d'])).toEqual(['a', 'b', 'c', 'd']);
  });

  it('caps the list but keeps the alerts on screen', () => {
    const ids = Array.from({ length: 8 }, (_, i) => `id${i}`);
    const capped = capReadIds(ids, new Set(['id0', 'id1']), 4);
    expect(capped).toHaveLength(4);
    expect(capped).toEqual(['id0', 'id1', 'id6', 'id7']);
  });

  it('writes to the oldest record when two tabs created one each', () => {
    const rec = (id: string): AlertStateRecord => ({ id, createdAt: '', customerId: 'u', readIds: [], updatedAt: '' });
    expect(primaryRecord([rec('12'), rec('9')])?.id).toBe('9');
    expect(primaryRecord([])).toBeNull();
  });
});
