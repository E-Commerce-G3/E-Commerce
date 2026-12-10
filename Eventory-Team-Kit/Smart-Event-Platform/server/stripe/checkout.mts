import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type Stripe from 'stripe';
import type { Cart, CartItem } from '../../src/app/models/cart.ts';
import { openDelivery, type Delivery, type DeliveryAddress } from '../../src/app/models/delivery.ts';
import type { Order, OrderAddress, OrderDraft } from '../../src/app/models/order.ts';
import type { CheckoutState, CheckoutSeller } from '../../src/app/pages/commerce/checkout-session.ts';
import { orderItemSignatures } from '../../src/app/pages/commerce/checkout/checkout-pricing.ts';
import { isStripeCheckoutUrl, stripeMinor, stripeQuote, type StripeCheckoutResult, type StripeCurrency } from '../../src/app/pages/commerce/payment/stripe-contract.ts';
import { mock, MockResponseError, PaymentError, quote } from './commerce.mts';

type CartCleanup = { id: string; items: CartItem[]; done?: boolean; plan?: { before: CartItem[]; after: CartItem[] } };
type Seller = CheckoutSeller & { orderId?: string; checking?: boolean };

interface Attempt {
  reference: string;
  customerId: string;
  started: number;
  returnOrigin: string;
  address?: OrderAddress;
  shipping?: DeliveryAddress;
  contact?: Delivery['contact'];
  sellers: Seller[];
  carts: CartCleanup[];
  originalFils: number;
  paymentCurrency: StripeCurrency;
  paymentMinor: number;
  sessionId?: string;
  verifiedAt?: string;
  outcome?: 'complete' | 'cancelled';
  cartNeedsReview?: boolean;
}

const definiteRejections = new Set([400, 401, 403, 404, 405, 413, 415, 422, 429]);

export function paymentCheckout(stripe: Stripe, directory: string, origin: string, commerce = { mock, quote }) {
  const busy = new Set<string>();

  function file(uid: string): string {
    return join(directory, digest(uid) + '.json');
  }

  async function read(path: string): Promise<Attempt | undefined> {
    try {
      return JSON.parse(await readFile(path, 'utf8')) as Attempt;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  async function save(attempt: Attempt): Promise<void> {
    const target = file(attempt.customerId);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(target + '.tmp', JSON.stringify(attempt), { mode: 0o600 });
    await rename(target + '.tmp', target);
  }

  async function exclusively<T>(uid: string, operation: () => Promise<T>): Promise<T> {
    if (busy.has(uid)) throw new PaymentError(409, 'A payment request is still processing. Check its status again.');
    busy.add(uid);
    try {
      return await operation();
    } finally {
      busy.delete(uid);
    }
  }

  async function createSession(attempt: Attempt): Promise<Stripe.Checkout.Session> {
    if (Date.now() - attempt.started > 20 * 60 * 60 * 1000) {
      throw new PaymentError(409, 'This Stripe session needs manual reconciliation before a new checkout.');
    }
    const path = attempt.returnOrigin + '/payment?stripe=' + attempt.reference;
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', allowed_payment_method_types: ['card'],
      wallet_options: { link: { display: 'never' } },
      adaptive_pricing: { enabled: false },
      automatic_tax: { enabled: false },
      client_reference_id: attempt.reference,
      line_items: [{
        quantity: 1,
        price_data: { currency: attempt.paymentCurrency.toLowerCase(), unit_amount: attempt.paymentMinor,
          product_data: { name: 'Eventory purchase (Sandbox)' } },
      }],
      success_url: path + '&return=success',
      cancel_url: path + '&return=cancel',
      metadata: { eventoryCheckout: attempt.reference, eventoryOwner: digest(attempt.customerId) },
    }, { idempotencyKey: 'eventory-sandbox-' + digest(attempt.customerId + ':' + attempt.reference) });
    verifySession(attempt, session);
    attempt.sessionId = session.id;
    await save(attempt);
    return session;
  }

  async function ownedOrders(attempt: Attempt): Promise<Order[]> {
    const rows = await commerce.mock<Order[]>('orders', { query: { customerId: attempt.customerId } }).catch(error =>
      error instanceof MockResponseError && error.status === 404 ? [] : Promise.reject(error));
    return rows.filter(row => row?.customerId === attempt.customerId && row.checkoutRef === attempt.reference);
  }

  async function fulfill(attempt: Attempt, session: Stripe.Checkout.Session): Promise<void> {
    const intent = session.payment_intent;
    if (!intent || typeof intent === 'string' || intent.livemode !== false || intent.status !== 'succeeded'
      || intent.amount !== attempt.paymentMinor || intent.amount_received !== attempt.paymentMinor
      || intent.currency !== attempt.paymentCurrency.toLowerCase()
      || intent.payment_method_types.length !== 1 || intent.payment_method_types[0] !== 'card') {
      throw new PaymentError(409, 'Stripe has not verified the expected Sandbox card payment.');
    }
    const charge = intent.latest_charge;
    if (!charge || typeof charge === 'string' || charge.livemode !== false || charge.paid !== true
      || charge.payment_method_details?.type !== 'card' || charge.payment_method_details.card?.wallet) {
      throw new PaymentError(409, 'Stripe did not confirm a direct Sandbox card payment.');
    }
    attempt.verifiedAt ??= new Date().toISOString();
    const saved = await ownedOrders(attempt);
    let cumulativeFils = 0;
    for (const seller of attempt.sellers) {
      const originalFils = Math.round(seller.total * 1000);
      const paymentMinor = stripeMinor(cumulativeFils + originalFils, attempt.paymentCurrency)
        - stripeMinor(cumulativeFils, attempt.paymentCurrency);
      cumulativeFils += originalFils;
      const draft: OrderDraft & { status: 'pending'; createdAt: string } = {
        // MockAPI would generate a random createdAt; send the real time (integration 2026-12-09).
        createdAt: new Date().toISOString(),
        customerId: attempt.customerId, checkoutRef: attempt.reference, status: 'pending',
        address: attempt.address!, items: seller.items, totalPrice: seller.total, eventId: null,
        ...(seller.deliveryProviderId && attempt.shipping ? { delivery: openDelivery(seller.deliveryProviderId,
          attempt.shipping, seller.subtotal, seller.deliveryFee, attempt.contact) } : {}),
        payment: { method: 'stripeSandbox', provider: 'stripe', testMode: true, status: 'paid',
          checkoutSessionId: session.id, paymentIntentId: intent.id, originalFils, originalCurrency: 'JOD',
          paymentMinor, transactionPaymentMinor: attempt.paymentMinor, paymentCurrency: attempt.paymentCurrency,
          verifiedAt: attempt.verifiedAt },
      };
      const matches = saved.filter(order => order.items?.some(item => item?.companyId === seller.companyId
        && seller.items.some(line => line.productId === item.productId)));
      if (matches.length > 1 || (matches.length === 1 && !matchingOrder(matches[0], draft))) {
        throw new PaymentError(409, 'An existing seller order needs manual reconciliation.');
      }
      if (matches[0]) {
        seller.orderId = matches[0].id;
        await save(attempt);
        continue;
      }
      if (seller.checking || seller.orderId) {
        throw new PaymentError(409, 'A seller order write is unverified. Check again before attempting another payment.');
      }
      seller.checking = true;
      await save(attempt);
      try {
        const created = await commerce.mock<Order>('orders', { method: 'POST', body: draft });
        if (!matchingOrder(created, draft)) throw new Error('Unverified seller order');
        seller.orderId = created.id;
        await save(attempt);
      } catch (error) {
        if (error instanceof MockResponseError && definiteRejections.has(error.status)) {
          seller.checking = false;
          await save(attempt);
        }
        throw new PaymentError(503, 'Stripe received payment. Check again to finish saving your orders.');
      }
    }
    for (const cart of attempt.carts) await cleanCart(attempt, cart);
    attempt.outcome = 'complete';
    attempt.address = undefined;
    attempt.shipping = undefined;
    attempt.contact = undefined;
    attempt.carts = [];
    await save(attempt);
  }

  async function cleanCart(attempt: Attempt, selection: CartCleanup): Promise<void> {
    if (selection.done) return;
    const current = await commerce.mock<Cart>('carts', { id: selection.id }).catch(error =>
      error instanceof MockResponseError && error.status === 404 ? null : Promise.reject(error));
    if (current && current.customerId === attempt.customerId && current.type === 'sale' && current.id === selection.id) {
      if (!selection.plan) {
        const quantities = new Map(selection.items.map(item => [item.productId, item.quantity]));
        const after = current.items.flatMap(item => {
          const bought = quantities.get(item.productId) ?? 0;
          if (item.quantity < bought) {
            attempt.cartNeedsReview = true;
            return [item];
          }
          return item.quantity === bought ? [] : [{ ...item, quantity: item.quantity - bought }];
        });
        selection.plan = { before: current.items, after };
        await save(attempt);
      }
      const { before, after } = selection.plan;
      if (!sameItems(current.items, after)) {
        if (!sameItems(current.items, before)) {
          attempt.cartNeedsReview = true;
        } else if (after.length) {
          const updated = await commerce.mock<Cart>('carts', { id: selection.id, method: 'PUT', body: {
            type: 'sale', rentalDates: null, items: after, quantity: after.reduce((sum, item) => sum + item.quantity, 0),
          } });
          if (!sameItems(updated.items, after)) throw new Error('Unverified cart update');
        } else {
          await commerce.mock('carts', { id: selection.id, method: 'DELETE' });
        }
      }
    } else if (current) {
      attempt.cartNeedsReview = true;
    }
    selection.done = true;
    await save(attempt);
  }

  async function resolve(attempt: Attempt, cancel = false): Promise<StripeCheckoutResult> {
    const reference = attempt.reference;
    if (attempt.outcome === 'complete') return {
      kind: 'complete', reference, orderIds: attempt.sellers.map(seller => seller.orderId!),
      cartNeedsReview: !!attempt.cartNeedsReview,
    };
    if (attempt.outcome === 'cancelled') return { kind: 'cancelled', reference };

    const session = attempt.sessionId
      ? await stripe.checkout.sessions.retrieve(attempt.sessionId, { expand: ['payment_intent.latest_charge'] })
      : await createSession(attempt);
    verifySession(attempt, session);
    if (session.status === 'complete' && session.payment_status === 'paid') {
      await fulfill(attempt, session);
      return resolve(attempt);
    }
    let expired = session.status === 'expired';
    if (cancel && session.status === 'open' && session.payment_status === 'unpaid') {
      const cancelled = await stripe.checkout.sessions.expire(session.id);
      verifySession(attempt, cancelled);
      expired = cancelled.status === 'expired' && cancelled.payment_status === 'unpaid';
    }
    if (expired && session.payment_status === 'unpaid') {
      attempt.outcome = 'cancelled';
      attempt.address = undefined;
      attempt.shipping = undefined;
      attempt.contact = undefined;
      attempt.carts = [];
      await save(attempt);
      return { kind: 'cancelled', reference };
    }
    if (session.status !== 'open' || session.payment_status !== 'unpaid' || !session.url || !isStripeCheckoutUrl(session.url)) {
      throw new PaymentError(409, 'Stripe has not confirmed payment. Check this attempt again.');
    }
    return { kind: 'open', reference, url: session.url,
      originalFils: attempt.originalFils, paymentMinor: attempt.paymentMinor, paymentCurrency: attempt.paymentCurrency };
  }

  return {
    start: (uid: string, reference: string, checkout: CheckoutState) => exclusively(uid, async () => {
      const existing = await read(file(uid));
      if (existing && (!existing.outcome || existing.reference === reference)) return resolve(existing);
      const snapshot = await commerce.quote(uid, checkout);
      const presentation = stripeQuote(snapshot.originalFils);
      if (!Number.isSafeInteger(presentation.paymentMinor) || presentation.paymentMinor < 50 || presentation.paymentMinor > 99_999_999) {
        throw new PaymentError(400, 'The total is outside the Stripe Sandbox card limits.');
      }
      const attempt: Attempt = { ...snapshot, ...presentation, customerId: uid, reference,
        sellers: snapshot.sellers.sort((a, b) => a.companyId.localeCompare(b.companyId)),
        started: Date.now(), returnOrigin: origin };
      await save(attempt);
      return resolve(attempt);
    }),
    status: (uid: string, reference: string, cancel = false) => exclusively(uid, async () => {
      const attempt = await read(file(uid));
      if (!attempt || attempt.reference !== reference) throw new PaymentError(404, 'This payment attempt was not found for your account.');
      return resolve(attempt, cancel);
    }),
    webhook: async (reference: string, sessionId: string) => {
      for (const name of await readdir(directory).catch(error =>
        (error as NodeJS.ErrnoException).code === 'ENOENT' ? [] : Promise.reject(error))) {
        if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
        const found = await read(join(directory, name));
        if (!found || found.reference !== reference || found.sessionId !== sessionId) continue;
        return exclusively(found.customerId, async () => {
          const attempt = await read(file(found.customerId));
          if (attempt?.reference !== reference || attempt.sessionId !== sessionId) return;
          await resolve(attempt);
        });
      }
    },
  };
}

function verifySession(attempt: Attempt, session: Stripe.Checkout.Session): void {
  if (session.livemode !== false || session.mode !== 'payment' || !session.id.startsWith('cs_test_')
    || (attempt.sessionId && attempt.sessionId !== session.id) || session.client_reference_id !== attempt.reference
    || session.metadata?.['eventoryCheckout'] !== attempt.reference
    || session.metadata?.['eventoryOwner'] !== digest(attempt.customerId)
    || session.amount_total !== attempt.paymentMinor || session.currency !== attempt.paymentCurrency.toLowerCase()) {
    throw new PaymentError(409, 'Stripe Checkout did not match the original Sandbox quote.');
  }
}

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function matchingOrder(order: Order, draft: OrderDraft): boolean {
  return !!order?.id && order.customerId === draft.customerId && order.checkoutRef === draft.checkoutRef
    && order.totalPrice === draft.totalPrice
    && (!draft.delivery || (order.delivery?.subtotal === draft.delivery.subtotal && order.delivery.fee === draft.delivery.fee))
    && order.payment?.method === 'stripeSandbox'
    && draft.payment.method === 'stripeSandbox' && order.payment.checkoutSessionId === draft.payment.checkoutSessionId
    && order.payment.paymentIntentId === draft.payment.paymentIntentId
    && order.payment.originalFils === draft.payment.originalFils && order.payment.paymentMinor === draft.payment.paymentMinor
    && order.payment.paymentCurrency === draft.payment.paymentCurrency && order.payment.originalCurrency === 'JOD'
    && order.payment.transactionPaymentMinor === draft.payment.transactionPaymentMinor
    && order.payment.testMode === true && order.payment.status === 'paid'
    && order.address?.line1 === draft.address.line1 && order.address?.city === draft.address.city
    && (order.address?.line2 || '') === (draft.address.line2 || '') && Array.isArray(order.items)
    && JSON.stringify(orderItemSignatures(order.items)) === JSON.stringify(orderItemSignatures(draft.items));
}

function sameItems(left: CartItem[], right: CartItem[]): boolean {
  const key = (items: CartItem[]) => JSON.stringify(items.map(item => JSON.stringify([item.productId, item.quantity])).sort());
  return key(left) === key(right);
}
