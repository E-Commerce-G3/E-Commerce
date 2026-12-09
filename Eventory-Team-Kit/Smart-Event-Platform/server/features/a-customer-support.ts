// Brief 14: AI Customer Support. Agent A.
// Answers questions about buying, renting, booking, cancellation, delivery, order status and
// platform rules, using the team's real rules and the signed-in customer's own records,
// and points to the page that does the job.
import * as data from '../core/data.ts';
import { readConversation, runChatAgent } from '../core/chat.ts';
import type { Feature } from '../core/feature.ts';
import type { ToolDefinition } from '../core/llm.ts';
import { companyNames, RENTAL_DELIVERY_FEE, RENTAL_DEPOSIT_RATE } from '../core/tools.ts';

// Platform rules, from AGENTS.md, docs/shared-contracts.md and the owners' task files.
const POLICIES = `
Eventory rules (use these, don't invent others):
- Accounts: customers can sign up and use the site at once. Companies and service providers start "pending" until an admin approves them. Suspended accounts can't log in.
- Buying: add products to the cart, then Checkout (/checkout) and Payment (/payment). Payment is a simulation (mock card or cash on delivery) - no real money is charged. Each seller's order has a 3 JOD delivery fee.
- Order statuses: pending → confirmed → shipped → delivered. An order can be cancelled while pending or confirmed. Orders are at /account/orders.
- Renting: choose start date, end date and quantity on the product's rental page (/rentals/details/<productId>). Days count inclusively (20-22 Dec = 3 days). A full week uses the weekly price, extra days the daily price. Delivery fee ${RENTAL_DELIVERY_FEE} JOD per rental. Refundable deposit ${RENTAL_DEPOSIT_RATE * 100}% of the rental cost. The same item can't be rented beyond stock on overlapping dates.
- Rental statuses: pending (waiting for the company) → approved or rejected → delivered → returned, or returnedEarly. Early return: you pay only the days used (start to return date) plus delivery; the deposit is refunded separately. Pending rentals can be cancelled. Rentals are at /account/rentals.
- Bookings (services, venues, catering): statuses pending → approved or rejected → completed; can be cancelled. Bookings are at /account/bookings.
- Events: create an event (/events/create), list needs in its checklist, and link rentals, orders and bookings to it (/events).
- Wishlist at /wishlist, reviews at /account/reviews, profile at /account/profile, contact form at /contact.
- Prices are in Jordanian dinars (JOD).`;

const SYSTEM = `You are Eventory's customer support assistant. Be friendly, short and exact.
${POLICIES}
When the customer asks about their own orders, rentals or bookings, use the tools (they only return this customer's records). If they are not logged in, the tools say so: tell them to log in.
If you don't know, say so and point them to the contact form.
When a page would help, add a line at the end: GO: ["/account/rentals"] (up to 2 page paths from the rules above, no ids you don't know).`;

const LINK_TITLES: Record<string, string> = {
  '/account/orders': 'My orders',
  '/account/rentals': 'My rentals',
  '/account/bookings': 'My bookings',
  '/events': 'My events',
  '/events/create': 'Create an event',
  '/checkout': 'Checkout',
  '/cart': 'Cart',
  '/contact': 'Contact us',
  '/wishlist': 'Wishlist',
  '/account/profile': 'My profile',
  '/products': 'Browse products',
};

function customerTools(customerId: string): ToolDefinition[] {
  const need = () => (customerId ? null : { error: 'The customer is not logged in.' });
  return [
    {
      name: 'my_rentals',
      description: "The logged-in customer's rentals with status, dates, quantity and total.",
      parameters: { type: 'object', properties: {} },
      run: async () => {
        const missing = need();
        if (missing) return missing;
        const [rentals, products, names] = await Promise.all([data.rentals(), data.customerProducts(), companyNames()]);
        return rentals
          .filter((r: any) => String(r.customerId) === customerId)
          .map((r: any) => ({
            id: r.id, status: r.status, product: products.find((p: any) => String(p.id) === String(r.productId))?.name ?? r.productId,
            company: names.get(String(r.companyId)) ?? r.companyId, quantity: r.quantity, startDate: r.startDate, endDate: r.endDate,
            totalPrice: r.totalPrice, deposit: r.deposit, deliveryDate: r.deliveryDate, returnDate: r.returnDate, page: `/account/rentals/${r.id}`,
          }));
      },
    },
    {
      name: 'my_orders',
      description: "The logged-in customer's purchase orders with status, items and total.",
      parameters: { type: 'object', properties: {} },
      run: async () => {
        const missing = need();
        if (missing) return missing;
        return (await data.orders())
          .filter((o: any) => String(o.customerId) === customerId)
          .map((o: any) => ({ id: o.id, status: o.status, createdAt: o.createdAt, totalPrice: o.totalPrice, items: (o.items ?? []).map((i: any) => `${i.quantity} × ${i.productName}`) }));
      },
    },
    {
      name: 'my_bookings',
      description: "The logged-in customer's service, venue and catering bookings.",
      parameters: { type: 'object', properties: {} },
      run: async () => {
        const missing = need();
        if (missing) return missing;
        return (await data.bookings())
          .filter((b: any) => String(b.customerId) === customerId)
          .map((b: any) => ({ id: b.id, status: b.status, type: b.bookingType, date: b.date, time: b.time, guests: b.guests, price: b.price }));
      },
    },
  ];
}

const feature: Feature = {
  brief: [14],
  name: 'customer-support',
  async handle(body) {
    const turns = readConversation(body);
    // The uid identifies whose records to read. MockAPI has no real security (AGENTS.md), so this
    // is a convenience lookup, not an access control.
    const customerId = typeof body.customerId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(body.customerId) ? body.customerId : '';
    return runChatAgent(SYSTEM, turns, customerTools(customerId), { linkTitles: LINK_TITLES, maxSteps: 4 });
  },
};

export default feature;
