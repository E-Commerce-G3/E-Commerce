import assert from 'node:assert/strict';
import test from 'node:test';
import { buildInventory, rentalAvailability, stockDay } from './inventory-stock.ts';

const today = stockDay('2026-12-09');
const dates = { startDate: '2026-12-09', endDate: '2026-12-10' };
const product = {
  id: '1', companyId: 'seller', name: 'Speakers', quantity: 5, offerType: 'both',
};
const order = { id: 'order', items: [{ companyId: product.companyId, productId: product.id, quantity: 1 }] };
const rental = { id: 'rental', companyId: product.companyId, productId: product.id, quantity: 1, ...dates };

function balance(orders, rentals, exclude) {
  return buildInventory([product], orders, rentals, today, exclude)[0];
}

test('committed orders consume only their quantity, and cancelling releases it', () => {
  for (const status of ['confirmed', 'shipped', 'delivered', 'completed']) {
    const active = balance([{ ...order, status }], []);
    assert.equal(active.saleAvailable, 4);
    assert.equal(active.available, 4);
    assert.equal(rentalAvailability(active, dates), 4);
  }
  assert.equal(balance([{ ...order, status: 'cancelled' }], []).saleAvailable, 5);
});

test('an approved rental holds its quantity on its days only, end day included', () => {
  const booked = balance([], [{ ...rental, status: 'approved', quantity: 3 }]);
  assert.equal(booked.available, 2);
  assert.equal(rentalAvailability(booked, { startDate: '2026-12-10', endDate: '2026-12-12' }), 2);
  assert.equal(rentalAvailability(booked, { startDate: '2026-12-11', endDate: '2026-12-12' }), 5);
  assert.equal(rentalAvailability(booked, { startDate: '2026-12-20', endDate: '2026-12-20' }), 5);
  // Selling permanently would collide with the booked days.
  assert.equal(booked.saleAvailable, 2);
});

test('overlapping rentals cannot exceed stock, and returns release a delivered rental', () => {
  const full = balance([], [
    { ...rental, id: 'a', status: 'approved', quantity: 3 },
    { ...rental, id: 'b', status: 'approved', quantity: 2, startDate: '2026-12-10', endDate: '2026-12-11' },
  ]);
  assert.equal(rentalAvailability(full, { startDate: '2026-12-10', endDate: '2026-12-10' }), 0);
  assert.equal(rentalAvailability(full, { startDate: '2026-12-11', endDate: '2026-12-11' }), 3);
  const out = balance([], [{ ...rental, status: 'delivered', quantity: 2 }]);
  assert.equal(rentalAvailability(out, { startDate: '2026-12-20', endDate: '2026-12-21' }), 3);
  for (const status of ['returned', 'returnedEarly', 'cancelled']) {
    assert.equal(balance([], [{ ...rental, status, quantity: 2 }]).saleAvailable, 5);
  }
});

test('pending requests and excluded approval candidates do not consume stock', () => {
  assert.equal(balance([{ ...order, status: 'pending' }], [{ ...rental, status: 'pending' }]).saleAvailable, 5);
  assert.equal(balance([{ ...order, status: 'confirmed' }], [], { orderId: order.id }).saleAvailable, 5);
  assert.equal(balance([], [{ ...rental, status: 'approved' }], { rentalId: rental.id }).saleAvailable, 5);
});
