import test from 'node:test';
import assert from 'node:assert/strict';
import {
  companiesForFirebaseUid,
  reviewsForCustomerUid,
  ownsReview,
  updateOwnedCompany,
  updateOwnedReview,
  deleteOwnedReview,
  companyLineAmount,
  buildFinancialRows,
  pageErrorMessage,
} from './p6-page-logic.ts';

test('page errors retain actionable messages and use a fallback for unknown failures', () => {
  assert.equal(pageErrorMessage(new Error('سجّل الدخول لعرض عناوينك.'), 'تعذر التحميل.'), 'سجّل الدخول لعرض عناوينك.');
  assert.equal(pageErrorMessage({ message: 'hidden' }, 'تعذر التحميل.'), 'تعذر التحميل.');
});

test('company selection is limited to exact Firebase UID ownership', () => {
  const rows = [
    { id: 'company-a', userId: 'uid-a' },
    { id: 'company-ab', userId: 'uid-ab' },
    { id: 'company-b', userId: 'uid-b' },
  ];

  assert.deepEqual(companiesForFirebaseUid('uid-a', rows).map(({ id }) => id), ['company-a']);
  assert.deepEqual(companiesForFirebaseUid('uid-missing', rows), []);
  assert.deepEqual(companiesForFirebaseUid('', rows), []);
});

test('reviews are filtered and guarded by exact customer ownership', () => {
  const rows = [
    { id: 'review-a', customerId: 'uid-a', review: 'A' },
    { id: 'review-b', customerId: 'uid-b', review: 'B' },
  ];

  assert.deepEqual(reviewsForCustomerUid('uid-a', rows), [rows[0]]);
  assert.equal(ownsReview('uid-a', rows[0]), true);
  assert.equal(ownsReview('uid-a', rows[1]), false);
  assert.equal(ownsReview('', rows[0]), false);
});

test('company update calls the API only for an owned company and verifies the mocked response', async () => {
  const company = { id: 'company-a', userId: 'uid-a' };
  const payload = { name: 'Updated name', contactInfo: { email: 'owner@example.test', phone: '+96260000000' } };
  const calls = [];
  const saved = await updateOwnedCompany('uid-a', company, payload, async (id, patch) => {
    calls.push({ id, patch });
    return { ...company, ...patch };
  });

  assert.deepEqual(calls, [{ id: 'company-a', patch: payload }]);
  assert.equal(saved.userId, 'uid-a');
  await assert.rejects(() => updateOwnedCompany('uid-b', company, payload, async () => {
    throw new Error('unowned company must never call API');
  }), /ownership/i);
  await assert.rejects(() => updateOwnedCompany('uid-a', company, payload, async () => ({ id: 'company-a', userId: 'uid-b' })), /ownership/i);
});

test('review edit and delete use mocked CRUD responses and block non-owner writes', async () => {
  const review = { id: 'review-a', customerId: 'uid-a', targetId: 'product-a', targetType: 'product', rating: 4, review: 'Original' };
  const calls = [];
  const port = {
    update: async (id, patch) => {
      calls.push(['update', id, patch]);
      return { ...review, ...patch };
    },
    delete: async (id) => { calls.push(['delete', id]); },
  };

  const updated = await updateOwnedReview('uid-a', review, 'Edited text', port);
  assert.equal(updated.review, 'Edited text');
  assert.deepEqual(calls, [['update', 'review-a', { review: 'Edited text' }]]);
  await deleteOwnedReview('uid-a', review, port);
  assert.deepEqual(calls[1], ['delete', 'review-a']);
  await assert.rejects(() => updateOwnedReview('uid-b', review, 'No', port), /ownership/i);
  await assert.rejects(() => deleteOwnedReview('uid-b', review, port), /ownership/i);
  assert.equal(calls.length, 2);
});

test('company sales sum only matching item amounts, never the whole mixed-company order', () => {
  const mixedItems = [
    { companyId: 'company-a', productId: 'product-a', productName: 'A', quantity: 2, unitPrice: 12 },
    { companyId: 'company-b', productId: 'product-b', productName: 'B', quantity: 3, unitPrice: 50 },
  ];

  assert.equal(companyLineAmount(mixedItems, 'company-a'), 24);
  assert.equal(companyLineAmount(mixedItems, 'company-b'), 150);
  assert.equal(companyLineAmount(mixedItems, 'company-c'), 0);
  assert.equal(companyLineAmount([{ ...mixedItems[0], quantity: 0 }], 'company-a'), 0);
});

test('financial rows enforce company, date, and cancelled or rejected filters', () => {
  const result = buildFinancialRows('company-a', '2026-12-01', '2026-12-31', {
    orders: [
      { id: 'order-a', status: 'confirmed', createdAt: '2026-12-01T10:00:00Z', totalPrice: 999, items: [
        { companyId: 'company-a', productId: 'pa', productName: 'A', quantity: 2, unitPrice: 12 },
        { companyId: 'company-b', productId: 'pb', productName: 'B', quantity: 3, unitPrice: 50 },
      ] },
      { id: 'order-cancelled', status: 'cancelled', createdAt: '2026-12-10T10:00:00Z', totalPrice: 44, items: [
        { companyId: 'company-a', productId: 'pa', productName: 'A', quantity: 1, unitPrice: 44 },
      ] },
      { id: 'order-old', status: 'delivered', createdAt: '2026-11-30T23:59:59Z', totalPrice: 11, items: [
        { companyId: 'company-a', productId: 'pa', productName: 'A', quantity: 1, unitPrice: 11 },
      ] },
    ],
    rentals: [
      { id: 'rental-a', companyId: 'company-a', status: 'returned', startDate: '2026-12-31', totalPrice: 25 },
      { id: 'rental-rejected', companyId: 'company-a', status: 'rejected', startDate: '2026-12-12', totalPrice: 30 },
      { id: 'rental-other', companyId: 'company-b', status: 'returned', startDate: '2026-12-12', totalPrice: 70 },
    ],
    bookings: [
      { id: 'booking-a', providerId: 'company-a', status: 'completed', date: '2026-12-15', price: 60 },
      { id: 'booking-cancelled', providerId: 'company-a', status: 'cancelled', date: '2026-12-15', price: 80 },
    ],
  });

  assert.deepEqual(result.totals, { sales: 24, rentals: 25, bookings: 60 });
  assert.deepEqual(result.rows.map(({ id }) => id), ['order-a', 'booking-a', 'rental-a']);
  assert.equal(result.combinedTotal, null);
});
