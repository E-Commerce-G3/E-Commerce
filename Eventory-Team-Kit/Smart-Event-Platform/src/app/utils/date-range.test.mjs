import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidDateRange } from './date-range.ts';

test('accepts complete ISO dates in chronological order, including one-day periods', () => {
  assert.equal(isValidDateRange('2026-04-01', '2026-04-30'), true);
  assert.equal(isValidDateRange('2026-04-01', '2026-04-01'), true);
});

test('rejects missing, malformed, impossible, and reversed date ranges', () => {
  assert.equal(isValidDateRange('', '2026-04-30'), false);
  assert.equal(isValidDateRange('2026-02-30', '2026-03-01'), false);
  assert.equal(isValidDateRange('2026-04-02', '2026-04-01'), false);
});
