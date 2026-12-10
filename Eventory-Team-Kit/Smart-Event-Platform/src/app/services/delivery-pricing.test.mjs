import assert from 'node:assert/strict';
import test from 'node:test';
import { companyShare, companyShareOn, customerPrice, deliveryShare, withCustomerPrices } from './delivery-pricing.ts';
import { availabilityProblem, availabilityWindow, isSwitchedOn, windowAllows } from './product-availability.ts';

test('customers pay the company price + 15%, rounded to fils', () => {
  assert.equal(customerPrice(100), 115);
  assert.equal(customerPrice(2.5), 2.875);
  assert.equal(customerPrice(0.333), 0.383);
});

test('a customer amount splits back into the company price and the 15% delivery share', () => {
  assert.equal(companyShare(115), 100);
  assert.equal(deliveryShare(115), 15);
  assert.equal(companyShare(115) + deliveryShare(115), 115);
});

test('records before the change keep their full amount for the company', () => {
  assert.equal(companyShareOn(115, '2026-12-08T10:00:00.000Z'), 115);
  assert.equal(companyShareOn(115, '2026-12-09T10:00:00.000Z'), 100);
});

test('withCustomerPrices marks up numeric prices only and does not change the input', () => {
  const product = { salePrice: 10, dailyRentalPrice: 0, weeklyRentalPrice: undefined, name: 'Chair' };
  assert.deepEqual(withCustomerPrices(product), { salePrice: 11.5, dailyRentalPrice: 0, weeklyRentalPrice: undefined, name: 'Chair' });
  assert.equal(product.salePrice, 10);
});

test('the availability window reads ISO dates and ignores anything else', () => {
  assert.deepEqual(availabilityWindow({ availability: { availableFrom: '2026-12-20', availableUntil: '2027-01-31' } }), {
    from: '2026-12-20',
    until: '2027-01-31',
  });
  assert.deepEqual(availabilityWindow({ availability: { isAvailable: true } }), { from: null, until: null });
  assert.deepEqual(availabilityWindow({ availability: { availableFrom: '20/12/2026' } }), { from: null, until: null });
});

test('dates inside the window are allowed, inclusive at both ends', () => {
  const window = { from: '2026-12-20', until: '2026-12-31' };
  assert.equal(windowAllows(window, '2026-12-20', '2026-12-31'), true);
  assert.equal(windowAllows(window, '2026-12-19', '2026-12-22'), false);
  assert.equal(windowAllows(window, '2026-12-30', '2027-01-01'), false);
  assert.equal(windowAllows({ from: null, until: null }, '2020-01-01'), true);
  assert.equal(availabilityProblem(window, '2026-12-10'), 'Available from 2026-12-20.');
  assert.equal(availabilityProblem(window, '2026-12-25'), '');
});

test('a product is switched off only by an explicit false flag', () => {
  assert.equal(isSwitchedOn({ availability: { available: false } }), false);
  assert.equal(isSwitchedOn({ availability: { isAvailable: false } }), false);
  assert.equal(isSwitchedOn({ availability: {} }), true);
  assert.equal(isSwitchedOn(null), true);
});
