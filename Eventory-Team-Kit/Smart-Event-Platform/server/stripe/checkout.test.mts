import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type Stripe from 'stripe';
import type { CheckoutState } from '../../src/app/pages/commerce/checkout-session.ts';
import type { OrderDraft } from '../../src/app/models/order.ts';
import { stripeQuote } from '../../src/app/pages/commerce/payment/stripe-contract.ts';
import { paymentCheckout } from './checkout.mts';
import { MockResponseError } from './commerce.mts';

test('retains exact JOD when supported and converts finer totals to integer US cents', () => {
  assert.deepEqual(stripeQuote(3100), { originalFils: 3100, paymentCurrency: 'JOD', paymentMinor: 3100 });
  assert.deepEqual(stripeQuote(3101), { originalFils: 3101, paymentCurrency: 'USD', paymentMinor: 437 });
});

async function fixture(splitDelivery = false) {
  const directory = await mkdtemp(join(tmpdir(), 'eventory-stripe-'));
  const reference = randomUUID(), uid = 'fixture-buyer';
  const orders: (OrderDraft & { id: string })[] = [];
  const items = [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 2 }];
  let cart = { id: 'cart1', customerId: uid, type: 'sale', items: [...items] };
  const presentation = stripeQuote(splitDelivery ? 17250 : 10004);
  const currency = presentation.paymentCurrency.toLowerCase();
  const amount = presentation.paymentMinor;
  const session = {
    id: 'cs_test_fixture', livemode: false, mode: 'payment', status: 'open', payment_status: 'unpaid',
    amount_total: amount, currency, url: 'https://checkout.stripe.com/c/pay/cs_test_fixture',
    client_reference_id: '', metadata: {}, payment_intent: null,
  };
  let createCount = 0, writeCount = 0, cleanupCount = 0;
  let orderFailure: 'none' | 'rejected' | 'uncertain' | 'applied' = 'none';
  let cleanupFailure: 'none' | 'rejected' | 'applied' = 'none';
  const StripeFixture = { checkout: { sessions: {
    create: async (params: Stripe.Checkout.SessionCreateParams) => {
      const price = params.line_items?.[0]?.price_data;
      assert.ok(price);
      createCount++;
      session.client_reference_id = params.client_reference_id ?? '';
      session.metadata = params.metadata ?? {};
      assert.equal(price.unit_amount, amount);
      assert.deepEqual(params.allowed_payment_method_types, ['card']);
      return session;
    },
    retrieve: async () => session,
    expire: async () => { session.status = 'expired'; return session; },
  } } } as unknown as Stripe;
  const seller = (id: string, index: number, total: number) => ({
    companyId: id, total, subtotal: total - 3, deliveryFee: 3,
    items: [{ ...items[index], companyId: id, productName: 'Fixture ' + id, unitPrice: (total - 3) / items[index].quantity }],
  });
  const shipping = { city: 'Amman', area: 'Area', street: 'Fixture Street', building: '1' };
  const store = {
    quote: async () => ({
      address: { line1: 'Fixture Street', city: 'Amman' }, originalFils: presentation.originalFils,
      ...(splitDelivery ? { shipping } : {}),
      sellers: splitDelivery ? items.map((item, index) => ({
        companyId: 'seller1', deliveryProviderId: 'carrier' + index,
        total: item.quantity * 5.75, subtotal: item.quantity * 5, deliveryFee: item.quantity * 0.75,
        items: [{ ...item, companyId: 'seller1', productName: 'Fixture ' + item.productId, unitPrice: 5 }],
      })) : [seller('seller1', 0, 5.001), seller('seller2', 1, 5.003)],
      carts: [{ id: 'cart1', items }],
    }),
    mock: async (resource, options = {}) => {
      if (resource === 'orders') {
        if (!options.method) return orders.slice();
        writeCount++;
        if (orderFailure === 'rejected') throw new MockResponseError(422);
        if (orderFailure === 'uncertain') throw new Error();
        const row = { ...(options.body as OrderDraft), id: String(writeCount) };
        orders.push(row);
        if (orderFailure === 'applied') throw new Error();
        return row;
      }
      if (resource === 'carts') {
        if (!options.method) return cart;
        cleanupCount++;
        if (cleanupFailure === 'rejected') throw new MockResponseError(503);
        if (options.method === 'PUT') cart = { ...cart, ...(options.body as Partial<typeof cart>) };
        if (cleanupFailure === 'applied') throw new Error();
        return cart;
      }
      throw new Error('Unexpected fixture request');
    },
  } as NonNullable<Parameters<typeof paymentCheckout>[3]>;
  const connection = () => paymentCheckout(StripeFixture, directory, 'http://localhost:4200', store);
  const conn = connection();
  const start = (id = uid, ref = reference) => conn.start(id, ref, {} as CheckoutState);
  const status = (cancel = false) => conn.status(uid, reference, cancel);
  function markPaid() {
    Object.assign(session, {
      status: 'complete', payment_status: 'paid',
      payment_intent: { id: 'pi_fixture', amount, amount_received: amount,
        payment_method_types: ['card'], currency, status: 'succeeded', livemode: false,
        latest_charge: { id: 'ch_fixture', paid: true, livemode: false, payment_method_details: { type: 'card', card: { wallet: null } } } },
    });
  }
  return {
    uid, reference, start, status, conn, connection, session, orders, markPaid,
    counts: () => [createCount, writeCount, cleanupCount],
    orderFailure: (failure: typeof orderFailure) => { orderFailure = failure; },
    cleanupFailure: (failure: typeof cleanupFailure) => { cleanupFailure = failure; },
    addItem: () => { cart.items = [...cart.items, { productId: 'new-item', quantity: 1 }]; },
    cartItems: () => cart.items,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
}

test('only completes the expected paid session once after restart and webhook replay', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  const creating = f.start();
  await assert.rejects(f.start(), /still processing/);
  assert.equal((await creating).kind, 'open');
  assert.equal((await f.start(f.uid, randomUUID())).reference, f.reference);
  await assert.rejects(f.conn.status('other-user', f.reference), /not found/);
  await assert.rejects(f.conn.status(f.uid, randomUUID()), /not found/);
  await f.conn.webhook(f.reference, 'cs_test_other');
  assert.equal((await f.status()).kind, 'open');
  assert.equal(f.orders.length, 0);
  f.markPaid();
  f.session.amount_total++;
  await assert.rejects(f.status(), /match/);
  f.session.amount_total--;
  f.session.livemode = true;
  await assert.rejects(f.status(), /match/);
  f.session.livemode = false;
  await f.conn.webhook(f.reference, f.session.id);
  await f.conn.webhook(f.reference, f.session.id);
  assert.deepEqual(f.counts(), [1, 2, 1]);
  const recovered = await f.connection().status(f.uid, f.reference);
  assert.equal(recovered.kind, 'complete');
  assert.equal(f.orders.reduce((sum, row) => {
    assert.equal(row.payment.method, 'stripeSandbox');
    return sum + (row.payment.method === 'stripeSandbox' ? row.payment.paymentMinor : 0);
  }, 0), 1411);
});

test('cancellation expires an unpaid session and keeps the cart', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.start();
  assert.equal((await f.status(true)).kind, 'cancelled');
  assert.equal((await f.status()).kind, 'cancelled');
  assert.deepEqual(f.counts(), [1, 0, 0]);
});

test('recovers a paid order after a rejection and an applied cart write with lost response', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.start();
  f.addItem();
  f.markPaid();
  f.orderFailure('rejected');
  await assert.rejects(f.status(), /received payment/);
  f.orderFailure('none');
  f.cleanupFailure('applied');
  await assert.rejects(f.status());
  assert.equal((await f.connection().status(f.uid, f.reference)).kind, 'complete');
  assert.deepEqual(f.counts(), [1, 3, 1]);
  assert.deepEqual(f.cartItems(), [{ productId: 'new-item', quantity: 1 }]);
});

test('reconciles an applied order with a lost response and stops on a write with unknown outcome', async t => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.start();
  f.markPaid();
  f.orderFailure('applied');
  await assert.rejects(f.status(), /received payment/);
  f.orderFailure('uncertain');
  await assert.rejects(f.status(), /received payment/);
  f.orderFailure('none');
  await assert.rejects(f.connection().status(f.uid, f.reference), /unverified/);
  assert.deepEqual(f.counts(), [1, 2, 0]);
});

test('reconciles the same seller with two assigned providers after an interrupted Stripe write', async t => {
  const f = await fixture(true);
  t.after(f.cleanup);
  await f.start();
  f.markPaid();
  f.orderFailure('applied');
  await assert.rejects(f.status(), /received payment/);
  f.orderFailure('none');
  assert.equal((await f.connection().status(f.uid, f.reference)).kind, 'complete');
  assert.deepEqual(f.orders.map(order => [order.delivery?.providerId, order.delivery?.fee, order.delivery?.status]), [
    ['carrier0', 0.75, 'awaitingCompany'], ['carrier1', 1.5, 'awaitingCompany'],
  ]);
  assert.deepEqual(f.counts(), [1, 2, 1]);
});
