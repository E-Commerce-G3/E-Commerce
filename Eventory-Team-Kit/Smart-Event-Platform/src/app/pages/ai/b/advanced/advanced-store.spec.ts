import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { ADVANCED_DATA_IS_LOCAL, AdvancedStore, type StoredRecord } from './advanced-store';

// The three advanced record kinds share the one MockAPI resource `/advanced`, told apart by `recordType`.
const base = `${String((environment.api as Record<string, string>)['advanced']).replace(/\/+$/, '')}/advanced`;

describe('AdvancedStore on the shared MockAPI resource', () => {
  let store: AdvancedStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(AdvancedStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses MockAPI, not this browser', () => {
    expect(ADVANCED_DATA_IS_LOCAL).toBe(false);
  });

  it('lists one kind by recordType and keeps only exact matches', async () => {
    const result = firstValueFrom(store.list<StoredRecord & { customerId: string }>('rfqs', { customerId: 'u1' }));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('recordType')).toBe('rfq');
    expect(req.request.params.get('customerId')).toBe('u1');
    req.flush([
      { id: '1', createdAt: '', recordType: 'rfq', customerId: 'u1' },
      { id: '2', createdAt: '', recordType: 'rfq', customerId: 'u10' },
      { id: '3', createdAt: '', recordType: 'contract', customerId: 'u1' },
    ]);
    expect((await result).map((r) => r.id)).toEqual(['1']);
  });

  it('treats a 404 list as empty', async () => {
    const result = firstValueFrom(store.list<StoredRecord & { companyId: string }>('equipment-units', { companyId: '9' }));
    http.expectOne((r) => r.url === base).flush('Not found', { status: 404, statusText: 'Not Found' });
    expect(await result).toEqual([]);
  });

  it('returns null for an id that belongs to another kind', async () => {
    const result = firstValueFrom(store.get('contracts', '5'));
    http.expectOne(`${base}/5`).flush({ id: '5', createdAt: '', recordType: 'rfq' });
    expect(await result).toBeNull();
  });

  it('adds recordType on create and keeps it on update', async () => {
    const created = firstValueFrom(store.create<StoredRecord & { title: string }>('contracts', { title: 'A' }));
    const post = http.expectOne(base);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toMatchObject({ title: 'A', recordType: 'contract' });
    expect(typeof post.request.body.createdAt).toBe('string');
    post.flush({ ...post.request.body, id: '7' });
    expect((await created).id).toBe('7');

    const updated = firstValueFrom(store.update('contracts', '7', { recordType: 'rfq', title: 'B' } as never));
    const put = http.expectOne(`${base}/7`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ title: 'B', recordType: 'contract' });
    put.flush({ id: '7', createdAt: '', recordType: 'contract', title: 'B' });
    await updated;
  });
});
