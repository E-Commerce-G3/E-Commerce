import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRecordsByCompanyId } from './p6-company-data-utils.ts';

test('filters team records by an exact companyId and never includes unrelated companies', () => {
  const records = [
    { id: 'product-1', companyId: '1' },
    { id: 'product-2', companyId: 'test-company-1' },
    { id: 'service-1', companyId: 'eventory-demo-provider' },
  ];

  assert.deepEqual(filterRecordsByCompanyId(records, '1'), [records[0]]);
  assert.deepEqual(filterRecordsByCompanyId(records, 'missing-company'), []);
  assert.deepEqual(filterRecordsByCompanyId(records, ''), []);
});
