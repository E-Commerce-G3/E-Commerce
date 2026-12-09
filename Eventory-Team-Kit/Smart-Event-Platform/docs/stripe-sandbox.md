# Stripe Sandbox for Eventory purchases

Ahmad authorized this test-only extension to AHM-04. Payment still offers Mock Card and Cash on Delivery. The optional local Node server adds Stripe-hosted Checkout. Firebase remains the identity and account-status authority. Orders, carts, prices, and stock use the existing shared MockAPI resources.

## Start locally

Use Node 24 or later. Put `STRIPE_MODE=test` and your Stripe Sandbox `STRIPE_SECRET_KEY` in the ignored project-root `.env.local`. Hosted Checkout needs only the server key. Leave `STRIPE_PUBLISHABLE_KEY` unset or supply a real Sandbox publishable key. The server rejects a missing or live secret and rejects any supplied publishable value without the test prefix.

```powershell
npm ci
npm run stripe:server
```

In a separate terminal:

```powershell
npm run start:stripe
```

Open `http://localhost:4200`. If Angular uses a different local origin, set `STRIPE_APP_ORIGIN` to that HTTP origin in `.env.local` and restart the payment server. `stripe.proxy.json` sends Stripe API calls from Angular to the service bound to loopback port 4242. Use `npm start` for the existing mock-only checkout.

The server verifies the Firebase ID token with Firebase Auth and reads the matching RTDB account before handling a browser request. It re-reads the cart, seller prices, orders and rentals, and rechecks stock and the approved delivery assignment, then calculates a 15% fee for each seller and provider group's merchandise subtotal. The browser quote is used to detect stale checkout details. The server keeps one in-flight Stripe attempt per customer in `tmp/stripe-checkout`, or in `STRIPE_JOURNAL_DIR` if set. Keep that local directory through a restart. It briefly stores the delivery snapshot required to create the order and removes that snapshot when the attempt completes or expires.

## Test payments and webhooks

1. Sign in with an active test customer, add sale products, and complete Checkout.
2. Select **Stripe Sandbox** and verify the original JOD total and any USD conversion before opening hosted Checkout.
3. In Stripe, use `4242 4242 4242 4242` for success or `4000 0000 0000 0002` for a generic decline. Use a future expiration date, any three-digit CVC, and synthetic billing details. Verify success opens the existing Order Confirmation page. A decline leaves the unpaid session open.
4. To test cancellation, return from Stripe, select **Cancel Sandbox attempt**, and verify the sale cart remains intact. To recover a completed attempt after a browser or network interruption, revisit Payment in the same tab or reopen the saved Stripe return URL and select **Check payment and orders**.

To forward signed events, run Stripe CLI while logged into the Sandbox:

```powershell
stripe listen --events checkout.session.completed,checkout.session.expired --forward-to http://127.0.0.1:4242/api/stripe/webhook
```

Save the listener's signing secret as `STRIPE_WEBHOOK_SECRET` in `.env.local` and restart the payment server. Submit a Sandbox payment through Eventory to produce an event with the correct checkout reference. Generic Stripe CLI fixture events lack Eventory metadata and are acknowledged without creating orders. The return path also verifies payment directly with Stripe when the listener is absent.

The webhook verifies the raw request body and Stripe signature, rejects live events, and retrieves the matching Checkout Session. The server checks ownership, checkout reference, test-mode flags, amount, currency, and the succeeded direct card charge. A success query parameter alone cannot create an order. Status checks and webhook delivery use the same fulfillment path. [Stripe test cards](https://docs.stripe.com/testing) · [Stripe Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment.md?ui=full-page)

## Currency policy

Stripe Sandbox accepted JOD totals in increments of 10 fils and rejected a test amount with finer precision. For totals divisible by 10 fils, the server sends the original amount in JOD fils. Other totals use USD cents at the fixed demo rate of 1 JOD = 1.41 USD, rounded once for the combined charge. The original Eventory total and every seller order remain in JOD.

## Order and reporting contract

| Field in `orders.payment` | Stripe Sandbox value |
|---|---|
| `method`, `provider`, `testMode` | `stripeSandbox`, `stripe`, `true` |
| `status` | `paid` after server verification |
| `checkoutSessionId`, `paymentIntentId` | Stripe transaction references |
| `originalCurrency`, `originalFils` | `JOD` and the seller’s original amount in fils |
| `paymentCurrency`, `paymentMinor` | `JOD` in fils or `USD` in cents, allocated to this seller |
| `transactionPaymentMinor` | Total for the single Stripe transaction, repeated for reference across its seller orders |
| `verifiedAt` | ISO timestamp when the server verified payment |

The order status remains a fulfillment status. A paid order starts at `pending`. Cash on Delivery and Mock Card keep their existing `{ method }` shape. Admin and Company views can show the method, paid status, Sandbox label, and transaction references. Sum `totalPrice` for seller revenue in JOD. For Stripe payment reporting, sum `paymentMinor` by currency or count `transactionPaymentMinor` once per `checkoutSessionId`. Never sum the repeated transaction total across seller orders.

## Recovery limits

Stripe session creation uses a customer-scoped idempotency key. The journal records seller order progress and cart mutations. After an interrupted MockAPI write, recovery checks exact customer, checkout reference, and seller. An order write with an unknown outcome and no matching record waits for reconciliation instead of issuing another POST. MockAPI is public and does not enforce unique orders or atomic inventory or cart updates. Run one local payment process. No shared production webhook, automatic refunds, live payment infrastructure, or new MockAPI resource is part of this integration.
