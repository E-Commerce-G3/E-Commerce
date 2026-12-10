import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import Stripe from 'stripe';
import { stripeReferencePattern } from '../../src/app/pages/commerce/payment/stripe-contract.ts';
import { activeCustomer, PaymentError } from './commerce.mts';
import { paymentCheckout } from './checkout.mts';

function configuration() {
  const { STRIPE_MODE, STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET } = process.env;
  if (STRIPE_MODE !== 'test' || !STRIPE_SECRET_KEY?.startsWith('sk_test_')
    || (STRIPE_PUBLISHABLE_KEY !== undefined && !STRIPE_PUBLISHABLE_KEY.startsWith('pk_test_'))
    || (STRIPE_WEBHOOK_SECRET !== undefined && !STRIPE_WEBHOOK_SECRET.startsWith('whsec_'))) {
    throw new Error('Provide test-mode Stripe configuration. A publishable key, if supplied, must be a pk_test_ key.');
  }
  const app = new URL(process.env['STRIPE_APP_ORIGIN'] ?? 'http://localhost:4200');
  if (app.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(app.hostname)
    || app.href !== app.origin + '/') throw new Error('Use a local Angular origin for Sandbox checkout.');
  return { key: STRIPE_SECRET_KEY, webhook: STRIPE_WEBHOOK_SECRET, origin: app.origin };
}

async function body(request: IncomingMessage): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 65_536) throw new PaymentError(413, 'Payment request is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function respond(response: ServerResponse, status: number, data: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

const config = configuration();
const stripe = new Stripe(config.key, { timeout: 12_000, maxNetworkRetries: 1 });
const checkout = paymentCheckout(stripe, process.env['STRIPE_JOURNAL_DIR'] ?? 'tmp/stripe-checkout', config.origin);

createServer(async (request, response) => {
  try {
    const { method, url } = request;
    if (method === 'GET' && url === '/api/stripe/config') return respond(response, 200, { enabled: true });
    if (method === 'POST' && url === '/api/stripe/webhook') {
      if (!config.webhook) throw new PaymentError(503, 'A Stripe webhook signing secret is required.');
      const signature = request.headers['stripe-signature'];
      const raw = await body(request);
      let event: Stripe.Event;
      try {
        if (typeof signature !== 'string') throw new Error();
        event = stripe.webhooks.constructEvent(raw, signature, config.webhook);
      } catch {
        throw new PaymentError(400, 'Invalid Stripe webhook signature.');
      }
      if (event.livemode !== false) throw new PaymentError(400, 'Only Sandbox events are accepted.');
      if (['checkout.session.completed', 'checkout.session.expired'].includes(event.type)) {
        const session = event.data.object as Stripe.Checkout.Session;
        const reference = session.metadata?.['eventoryCheckout'];
        if (session.livemode === false && reference && stripeReferencePattern.test(reference)) {
          await checkout.webhook(reference, session.id);
        }
      }
      return respond(response, 200, { received: true });
    }
    if (method !== 'POST' || !['/api/stripe/start', '/api/stripe/status', '/api/stripe/cancel'].includes(url ?? '')) {
      return respond(response, 404, { message: 'Stripe route unavailable.' });
    }
    if (request.headers.origin && request.headers.origin !== config.origin) throw new PaymentError(403, 'Use the configured Eventory origin.');
    const uid = await activeCustomer(request.headers.authorization);
    let data;
    try {
      data = JSON.parse((await body(request)).toString('utf8'));
    } catch (error) {
      if (error instanceof PaymentError) throw error;
      throw new PaymentError(400, 'Invalid payment request.');
    }
    if (typeof data?.reference !== 'string' || !stripeReferencePattern.test(data.reference)) {
      throw new PaymentError(400, 'Invalid payment reference.');
    }
    const result = url === '/api/stripe/start'
      ? await checkout.start(uid, data.reference, data.checkout)
      : await checkout.status(uid, data.reference, url === '/api/stripe/cancel');
    return respond(response, 200, result);
  } catch (error) {
    if (error instanceof PaymentError) return respond(response, error.status, { message: error.message });
    return respond(response, 503, { message: 'Payment verification or order fulfillment was interrupted. Check this attempt again.' });
  }
}).listen(4242, '127.0.0.1', () => {
  process.stdout.write('Stripe Sandbox service listening at http://127.0.0.1:4242\n');
});
