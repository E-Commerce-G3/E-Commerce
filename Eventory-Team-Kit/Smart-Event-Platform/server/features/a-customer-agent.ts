// AI customer agent (Agent B, 2026-12-10, Ghaith's request): the customer says what they want done
// ("book a photographer for my wedding on 20 Jan", "rent 100 white chairs 12–14 Feb", "create my
// event", "cancel my pending booking"). The model only searches and fills in a plan; this file
// checks the plan against fresh MockAPI data with the owners' rules (agent-rules.ts), asks for
// anything missing, and returns a proposal. Nothing is written here: the browser writes through the
// owners' Angular services after the customer presses Confirm, and payment stays on the checkout pages.
import * as data from '../core/data.ts';
import { bad, type Feature } from '../core/feature.ts';
import { runAgent, type ChatMessage, type ToolDefinition } from '../core/llm.ts';
import { availableForRent, companyNames } from '../core/tools.ts';
import {
  AGENT_ACTIONS, CATERING_SERVICE_TYPES, VENUE_EVENT_TYPES, bookingPrice, checkBooking, checkEvent, checkPurchase, checkRental,
  cleanPlan, dayLabel, dropUntypedValues, jod, keepKnownIds, shownIds, locationText, productOpen, purchaseQuote, rentalQuote, todayInAmman,
  type AgentPlan, type AgentProposal, type BookingKind, type CheckResult, type PlanFields,
} from '../../src/app/pages/ai/a/customer-agent/agent-rules.ts';

export interface AgentCard {
  kind: 'product' | BookingKind | 'booking';
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  price?: string;
  badges?: string[];
  link: string;
}

export interface AgentReply {
  reply: string;
  plan: AgentPlan | null;
  proposal: AgentProposal | null;
  cards: AgentCard[];
  suggestions: string[];
}

const LISTING_RESOURCE: Record<BookingKind, () => Promise<any[]>> = {
  service: data.services,
  venue: data.venues,
  catering: data.catering,
};
const LISTING_PATH: Record<BookingKind, string> = { service: 'services', venue: 'venues', catering: 'catering' };

// ---- Search tools (base prices, the same numbers the product and listing pages show) ----

function score(text: string, query: string): number {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  if (!words.length) return 1;
  const hay = text.toLowerCase();
  return words.reduce((n, w) => n + (hay.includes(w.replace(/(ies|es|s)$/, '')) ? 1 : 0), 0);
}

async function searchCatalog(args: { query?: string; offer?: string }) {
  const [products, names, categories] = await Promise.all([data.products(), companyNames(), data.categories().catch(() => [])]);
  const category = new Map(categories.map((c: any) => [String(c.id), String(c.name ?? '')]));
  const query = String(args.query ?? '');
  return products
    .map((p: any) => ({ p, s: score(`${p.name} ${p.description} ${category.get(String(p.categoryId)) ?? ''}`, query) }))
    .filter(({ p, s }) => s > 0
      && (args.offer !== 'rent' || ['rent', 'both'].includes(p.offerType))
      && (args.offer !== 'buy' || ['sale', 'both'].includes(p.offerType)))
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map(({ p }) => ({
      id: String(p.id), name: p.name, company: names.get(String(p.companyId)) ?? p.companyId, offerType: p.offerType,
      salePrice: p.salePrice, dailyRentalPrice: p.dailyRentalPrice, weeklyRentalPrice: p.weeklyRentalPrice, stock: p.quantity,
    }));
}

async function searchListings(args: { kind?: string; query?: string }) {
  const kinds = (['service', 'venue', 'catering'] as BookingKind[]).filter((k) => !args.kind || args.kind === 'any' || args.kind === k);
  const today = todayInAmman();
  const [lists, names] = await Promise.all([Promise.all(kinds.map((k) => LISTING_RESOURCE[k]().catch(() => []))), companyNames()]);
  const query = String(args.query ?? '');
  return kinds
    .flatMap((kind, i) => lists[i].map((r: any) => ({ kind, r, s: score(`${r.name} ${r.description ?? ''} ${kind}`, query) })))
    .filter(({ s }) => s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8)
    .map(({ kind, r, s: _ }) => ({
      kind, id: String(r.id), name: r.name, company: names.get(String(r.companyId)) ?? r.companyId,
      price: r.price, pricePerPerson: r.pricePerPerson, minimumOrder: r.minimumOrder, capacity: r.capacity,
      openDates: (Array.isArray(r.availableDates) ? r.availableDates : []).filter((d: unknown) => typeof d === 'string' && d >= today).slice(0, 12),
      menu: r.menu,
    }));
}

function planTool(): ToolDefinition {
  const s = (description: string) => ({ type: 'string', description });
  return {
    name: 'set_plan',
    description: 'Record the action the customer wants done and every detail they have given so far. Call it on every turn that is about an action, including when they answer a question or change a detail.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: [...AGENT_ACTIONS] },
        kind: { type: 'string', enum: ['service', 'venue', 'catering'], description: 'For book: what is being booked' },
        itemId: s('For book: the service, venue or catering id from search_listings'),
        packageId: s('For book: a package id, only if the customer chose one'),
        date: s('For book and create_event: YYYY-MM-DD'),
        time: s('For book: start time HH:MM (24h)'),
        guests: { type: 'integer', description: 'Number of guests (book) or attendees (create_event)' },
        eventType: s(`Event type. Venues accept: ${VENUE_EVENT_TYPES.join(', ')}`),
        serviceType: s(`For catering: ${CATERING_SERVICE_TYPES.join(', ')}`),
        location: s('Event address or area'),
        notes: s('Extra notes for the provider'),
        menuItems: { type: 'array', items: { type: 'string' }, description: 'For catering: chosen menu items, exactly as listed' },
        eventId: s("For book: one of the customer's own event ids from my_events, if they want it linked"),
        productId: s('For rent and buy: the product id from search_catalog'),
        quantity: { type: 'integer' },
        startDate: s('For rent: first day, YYYY-MM-DD'),
        endDate: s('For rent: last day, YYYY-MM-DD'),
        name: s('For create_event: the event name'),
        budget: { type: 'number', description: 'For create_event: budget in JOD' },
        description: s('For create_event: a short description'),
        bookingId: s('For cancel_booking: the booking id from my_bookings'),
      },
      required: ['action'],
    },
    run: async (args: any) => ({ recorded: true, action: args?.action }),
  };
}

function customerTools(customerId: string): ToolDefinition[] {
  const needLogin = { error: 'The customer is not logged in. Ask them to log in.' };
  return [
    {
      name: 'search_catalog',
      description: 'Search event equipment to rent or buy (chairs, tables, tents, sound, lighting, screens, stages, decor, cameras, catering equipment). Short English keywords.',
      parameters: { type: 'object', properties: { query: { type: 'string' }, offer: { type: 'string', enum: ['rent', 'buy'] } }, required: ['query'] },
      run: (args: any) => searchCatalog(args),
    },
    {
      name: 'search_listings',
      description: 'Search bookable services (photography, planning, DJ, decoration, transport...), venues and catering. Returns ids, prices, open dates, capacity and menus.',
      parameters: { type: 'object', properties: { kind: { type: 'string', enum: ['service', 'venue', 'catering', 'any'] }, query: { type: 'string' } }, required: ['query'] },
      run: (args: any) => searchListings(args),
    },
    {
      name: 'my_bookings',
      description: "The customer's own bookings (id, status, what, date).",
      parameters: { type: 'object', properties: {} },
      run: async () => (customerId ? (await myBookings(customerId)).map((b) => ({ id: b.id, status: b.status, what: b.label, date: b.date, time: b.time })) : needLogin),
    },
    {
      name: 'my_events',
      description: "The customer's own events (id, name, date).",
      parameters: { type: 'object', properties: {} },
      run: async () => (customerId
        ? (await data.events()).filter((e: any) => String(e.customerId) === customerId).map((e: any) => ({ id: String(e.id), name: e.name, date: e.date, type: e.type }))
        : needLogin),
    },
    planTool(),
    {
      name: 'clear_plan',
      description: 'Drop the current plan when the customer says never mind or wants to stop.',
      parameters: { type: 'object', properties: {} },
      run: async () => ({ cleared: true }),
    },
  ];
}

async function myBookings(customerId: string) {
  const [bookings, ...lists] = await Promise.all([data.bookings(), data.services().catch(() => []), data.venues().catch(() => []), data.catering().catch(() => [])]);
  const byKind: Record<string, any[]> = { service: lists[0], venue: lists[1], catering: lists[2] };
  return bookings
    .filter((b: any) => String(b.customerId) === customerId)
    .map((b: any) => ({
      id: String(b.id), status: String(b.status), date: String(b.date ?? ''), time: String(b.time ?? ''), bookingType: String(b.bookingType ?? ''),
      price: Number(b.price) || 0, guests: b.guests,
      label: byKind[b.bookingType]?.find((r: any) => String(r.id) === String(b.itemId))?.name ?? `${b.bookingType} #${b.itemId}`,
    }));
}

// ---- Delivery partner check (the same rule checkout uses: CommerceCatalog.undeliverable) ----

function partnerships(company: any): any[] {
  try {
    const raw = typeof company?.deliveryPartner === 'string' ? JSON.parse(company.deliveryPartner) : company?.deliveryPartner;
    return (Array.isArray(raw) ? raw : raw ? [raw] : []).filter((p) => p && typeof p === 'object');
  } catch {
    return [];
  }
}

async function deliveryProblem(product: any): Promise<string> {
  const companies = await data.companies();
  const seller = companies.find((c: any) => String(c.id) === String(product.companyId));
  const providerId = String(product.deliveryProviderId ?? '');
  const provider = companies.find((c: any) => String(c.id) === providerId && c.status === 'visible');
  if (!seller || !provider || partnerships(seller).find((p) => String(p.providerId) === providerId)?.status !== 'approved') {
    return `${product.name} can't be delivered right now (its company has no approved delivery partner), so it can't be checked out.`;
  }
  return '';
}

// ---- Resolution: plan + fresh data → question, problem or proposal ----

type Resolution =
  | { kind: 'ask'; questions: string[]; plan: AgentPlan; cards?: AgentCard[] }
  | { kind: 'problem'; message: string; plan: AgentPlan; cards?: AgentCard[] }
  | { kind: 'proposal'; proposal: AgentProposal };

const fromCheck = (plan: AgentPlan, check: CheckResult): Resolution | null => {
  if (check.problems.length) {
    const fields = { ...plan.fields };
    for (const p of check.problems) delete fields[p.field];
    // Ask for the other missing details in the same reply, so the customer answers everything at once.
    const more = check.missing.filter((m) => !check.problems.some((p) => p.field === m.field)).map((m) => m.question);
    return { kind: 'problem', message: [check.problems.map((p) => p.message).join(' '), ...more].join('\n'), plan: { ...plan, fields } };
  }
  if (check.missing.length) return { kind: 'ask', questions: check.missing.map((m) => m.question), plan };
  return null;
};

async function resolve(plan: AgentPlan, customerId: string, today: string): Promise<Resolution> {
  const f = plan.fields;
  switch (plan.action) {
    case 'book': {
      if (!f.kind || !f.itemId) return { kind: 'ask', questions: ['Which service, venue or catering should I book? Tell me what you are looking for, or pick one below.'], plan };
      const item = (await LISTING_RESOURCE[f.kind]()).find((r: any) => String(r.id) === f.itemId);
      if (!item) return { kind: 'problem', message: `I couldn't find that ${f.kind} any more. Pick another one.`, plan: { ...plan, fields: { ...f, itemId: undefined } } };
      const early = fromCheck(plan, checkBooking(f.kind, item, f, today));
      if (early) return early;
      let packagePrice: number | null = null;
      if (f.packageId) {
        const pkg = (await data.packages()).find((p: any) => String(p.id) === f.packageId && String(p.companyId) === String(item.companyId));
        if (f.kind !== 'service' || !pkg) {
          return { kind: 'problem', message: 'That package is not offered by this provider. I removed it; say if you want another one.', plan: { ...plan, fields: { ...f, packageId: undefined } } };
        }
        packagePrice = Number(pkg.price);
      }
      if (f.eventId) {
        const event = (await data.events()).find((e: any) => String(e.id) === f.eventId && String(e.customerId) === customerId);
        if (!event) return { kind: 'problem', message: "That event isn't one of yours, so I won't link it.", plan: { ...plan, fields: { ...f, eventId: undefined } } };
      }
      const price = bookingPrice(f.kind, item, f.guests!, packagePrice);
      if (!Number.isFinite(price) || price < 0) return { kind: 'problem', message: `${item.name} doesn't have a valid price yet, so it can't be booked.`, plan };
      const provider = (await companyNames()).get(String(item.companyId)) ?? '';
      const lines = [
        { label: 'What', value: `${item.name}${provider ? ` · ${provider}` : ''}` },
        { label: 'When', value: `${dayLabel(f.date!)} at ${f.time}` },
        { label: 'Guests', value: String(f.guests) },
        ...(f.eventType ? [{ label: 'Event', value: f.eventType }] : []),
        ...(f.serviceType ? [{ label: 'Service', value: f.serviceType }] : []),
        ...(f.menuItems?.length ? [{ label: 'Menu', value: f.menuItems.join(', ') }] : []),
        ...(f.kind === 'venue' ? [{ label: 'Where', value: locationText(item.location) || item.name }] : [{ label: 'Where', value: f.location! }]),
        ...(f.notes ? [{ label: 'Notes', value: f.notes }] : []),
      ];
      return {
        kind: 'proposal',
        proposal: {
          action: 'book', plan, lines, total: price, totalLabel: f.kind === 'catering' ? `${jod(item.pricePerPerson)} × ${f.guests} guests` : 'Price',
          title: `Book ${item.name}`,
          note: 'This sends a booking request. The provider approves or rejects it; nothing is charged now.',
          confirmLabel: 'Confirm booking', handsOverToPayment: false,
        },
      };
    }
    case 'rent':
    case 'buy': {
      if (!f.productId) return { kind: 'ask', questions: [`Which item should I ${plan.action === 'rent' ? 'rent' : 'buy'}? Tell me what you need, or pick one below.`], plan };
      const product = (await data.products()).find((p: any) => String(p.id) === f.productId);
      if (!product) return { kind: 'problem', message: "I couldn't find that product any more. Pick another one.", plan: { ...plan, fields: { ...f, productId: undefined } } };
      const offers = plan.action === 'rent' ? ['rent', 'both'] : ['sale', 'both'];
      if (!offers.includes(product.offerType)) {
        return { kind: 'problem', message: `${product.name} is ${product.offerType === 'rent' ? 'for rent only' : 'for sale only'}. Want me to ${plan.action === 'rent' ? 'buy' : 'rent'} it instead?`, plan };
      }
      const check = plan.action === 'rent' ? checkRental(f, today) : checkPurchase(f);
      const early = fromCheck(plan, check);
      if (early) return early;
      const blocked = productOpen(product.availability, plan.action === 'rent' ? f.startDate! : today, plan.action === 'rent' ? f.endDate! : today)
        || (await deliveryProblem(product));
      if (blocked) return { kind: 'problem', message: blocked, plan };
      const seller = (await companyNames()).get(String(product.companyId)) ?? '';
      if (plan.action === 'rent') {
        const free = await availableForRent(product, f.startDate!, f.endDate!);
        if (free < f.quantity!) {
          return {
            kind: 'problem', plan: { ...plan, fields: { ...f, quantity: undefined } },
            message: free ? `Only ${free} ${product.name} are free for every day of ${dayLabel(f.startDate!)} – ${dayLabel(f.endDate!)}. How many should I rent?` : `${product.name} is fully booked for those dates. Try other dates or another item.`,
          };
        }
        const q = rentalQuote(product, f.startDate!, f.endDate!, f.quantity!);
        if (!q) return { kind: 'problem', message: `${product.name} has no rental price.`, plan };
        return {
          kind: 'proposal',
          proposal: {
            action: 'rent', plan, title: `Rent ${f.quantity} × ${product.name}`, total: q.totalDue, totalLabel: 'Total due (refundable deposit included)',
            lines: [
              { label: 'Item', value: `${product.name}${seller ? ` · ${seller}` : ''}` },
              { label: 'Dates', value: `${dayLabel(f.startDate!)} – ${dayLabel(f.endDate!)} (${q.days} day${q.days === 1 ? '' : 's'})` },
              { label: 'Quantity', value: String(f.quantity) },
              { label: 'Rental', value: jod(q.rentalCost) },
              { label: 'Delivery (15%)', value: jod(q.deliveryFee) },
              { label: 'Refundable deposit (20%)', value: jod(q.deposit) },
            ],
            note: 'Confirm opens rental checkout with these details filled in. You add the delivery address and pay there.',
            confirmLabel: 'Continue to rental checkout', handsOverToPayment: true,
          },
        };
      }
      const q = purchaseQuote(Number(product.salePrice), f.quantity!);
      if (f.quantity! > Number(product.quantity)) {
        return { kind: 'problem', plan: { ...plan, fields: { ...f, quantity: undefined } }, message: `${product.name} has ${product.quantity} in stock. How many should I add?` };
      }
      return {
        kind: 'proposal',
        proposal: {
          action: 'buy', plan, title: `Add ${f.quantity} × ${product.name} to your cart`, total: q.total, totalLabel: 'Estimated total at checkout',
          lines: [
            { label: 'Item', value: `${product.name}${seller ? ` · ${seller}` : ''}` },
            { label: 'Quantity', value: String(f.quantity) },
            { label: 'Price', value: `${jod(product.salePrice)} each = ${jod(q.subtotal)}` },
            { label: 'Delivery (15%)', value: jod(q.deliveryFee) },
          ],
          note: 'Confirm adds it to your cart. You review the cart and pay on the checkout page.',
          confirmLabel: 'Add to cart', handsOverToPayment: true,
        },
      };
    }
    case 'create_event': {
      const early = fromCheck(plan, checkEvent(f, today));
      if (early) return early;
      return {
        kind: 'proposal',
        proposal: {
          action: 'create_event', plan, title: `Create the event "${f.name}"`,
          lines: [
            { label: 'Type', value: f.eventType! },
            { label: 'Date', value: dayLabel(f.date!) },
            { label: 'Where', value: f.location! },
            { label: 'Guests', value: String(f.guests) },
            { label: 'Budget', value: f.budget ? jod(f.budget) : 'Not set' },
            ...(f.description ? [{ label: 'About', value: f.description }] : []),
          ],
          note: 'Confirm creates the event in My events. You can link rentals, orders and bookings to it later.',
          confirmLabel: 'Create event', handsOverToPayment: false,
        },
      };
    }
    case 'cancel_booking': {
      if (!customerId) return { kind: 'problem', message: 'Log in with your customer account so I can see your bookings.', plan };
      const mine = await myBookings(customerId);
      const open = mine.filter((b) => b.status === 'pending' || b.status === 'approved');
      if (!f.bookingId) {
        if (!open.length) return { kind: 'problem', message: 'You have no pending or approved bookings to cancel.', plan };
        return {
          kind: 'ask', plan, questions: ['Which booking should I cancel? Pick one below.'],
          cards: open.slice(0, 6).map((b) => ({ kind: 'booking', id: b.id, title: `${b.label}`, subtitle: `${dayLabel(b.date)} at ${b.time}`, badges: [b.status], link: '/account/bookings' })),
        };
      }
      const booking = mine.find((b) => b.id === f.bookingId);
      if (!booking) return { kind: 'problem', message: "That booking isn't one of yours.", plan: { ...plan, fields: { ...f, bookingId: undefined } } };
      if (!['pending', 'approved'].includes(booking.status)) {
        return { kind: 'problem', message: `Booking #${booking.id} is ${booking.status}, so it can't be cancelled.`, plan: { ...plan, fields: { ...f, bookingId: undefined } } };
      }
      return {
        kind: 'proposal',
        proposal: {
          action: 'cancel_booking', plan, title: `Cancel booking #${booking.id}`,
          lines: [
            { label: 'What', value: booking.label },
            { label: 'When', value: `${dayLabel(booking.date)} at ${booking.time}` },
            { label: 'Status now', value: booking.status },
          ],
          note: 'The provider is told the booking is cancelled. This can’t be undone; you would need to book again.',
          confirmLabel: 'Cancel this booking', handsOverToPayment: false,
        },
      };
    }
  }
}

// ---- Cards for the items the model looked at ----

async function cardsFrom(toolResults: { name: string; result: unknown }[], plan: AgentPlan | null): Promise<AgentCard[]> {
  const cards: AgentCard[] = [];
  const seen = new Set<string>();
  const products = new Map((await data.products()).map((p: any) => [String(p.id), p]));
  for (const { name, result } of toolResults) {
    if (!Array.isArray(result)) continue;
    for (const r of result as any[]) {
      if (name === 'search_catalog' && !seen.has(`p${r.id}`)) {
        seen.add(`p${r.id}`);
        const p = products.get(String(r.id));
        if (!p) continue;
        const prices = [
          ['sale', 'both'].includes(p.offerType) ? `Buy ${jod(p.salePrice)}` : '',
          ['rent', 'both'].includes(p.offerType) ? `Rent ${jod(p.dailyRentalPrice)}/day` : '',
        ].filter(Boolean);
        cards.push({ kind: 'product', id: String(p.id), title: p.name, subtitle: r.company, image: p.images?.[0], price: prices.join(' · '), badges: [`${p.quantity} in stock`], link: `/products/${p.id}` });
      }
      if (name === 'search_listings' && !seen.has(`${r.kind}${r.id}`)) {
        seen.add(`${r.kind}${r.id}`);
        const listing = (await LISTING_RESOURCE[r.kind as BookingKind]()).find((x: any) => String(x.id) === r.id);
        cards.push({
          kind: r.kind, id: r.id, title: r.name, subtitle: r.company, image: listing?.images?.[0],
          price: r.kind === 'catering' ? `${jod(r.pricePerPerson)} per person` : r.price !== undefined ? jod(r.price) : undefined,
          badges: r.kind === 'venue' && r.capacity ? [`Up to ${r.capacity} guests`] : undefined,
          link: `/${LISTING_PATH[r.kind as BookingKind]}/${r.id}`,
        });
      }
    }
  }
  // Only the cards that fit the task, and once an item is chosen, just that one.
  const fits = (c: AgentCard) => !plan || (plan.action === 'book' ? c.kind !== 'product' && c.kind !== 'booking'
    : plan.action === 'rent' || plan.action === 'buy' ? c.kind === 'product' : false);
  const chosen = plan?.fields.itemId ?? plan?.fields.productId;
  return cards.filter(fits).filter((c) => !chosen || c.id === chosen).slice(0, 6);
}

// ---- The request ----

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function systemPrompt(plan: AgentPlan | null, today: string, signedIn: boolean): string {
  return `You are Eventory's customer agent. You do things for the customer on Eventory, an event marketplace in Jordan.
Actions you can prepare: book (a service, venue or catering), rent (event equipment for dates), buy (put equipment in the cart), create_event (a new event in My events), cancel_booking (one of the customer's bookings).
You can't pay, change orders or rentals, or do anything else; say so and point to the right page.

Today is ${DAYS[new Date(`${today}T00:00:00Z`).getUTCDay()]} ${today} (Jordan). A date without a year means its next future occurrence (for example, on ${today} "12 Feb" is ${Number(today.slice(0, 4)) + (today.slice(5) > '02-12' ? 1 : 0)}-02-12). Write dates as YYYY-MM-DD and times as HH:MM (24h).
The customer is ${signedIn ? 'logged in' : 'NOT logged in (they will be asked to log in before anything is saved)'}.
Current plan: ${plan ? JSON.stringify(plan) : 'none'}

How to work:
1. Find the exact item: search_catalog for equipment, search_listings for services, venues and catering. Use only ids that a tool returned or that appear in the conversation as [Shown: name (kind id N)] or "I choose ... (kind id N)"; when the customer answers about an item already shown, use its id without searching again. Lines like [Shown: ...] and [Proposal ...] are notes from the app: never write them yourself. A proposal marked done is finished.
2. Call set_plan with the action and every detail the customer has given so far, including details from earlier messages. When they answer a question or change a detail, call set_plan again with the full set.
3. If several items fit and the customer hasn't chosen, call set_plan without the item id and list the options by name in your reply.
4. If they want to stop, call clear_plan. If they only ask a question, answer it without set_plan.
5. Put every detail into set_plan, including places (a hotel or hall name is a location), notes and menu choices. Fill in what is obvious from their words ("my graduation party" → eventType Graduation, name "Graduation party"), but never guess dates, times, quantities or guest counts.
6. Never say that something is booked, rented, added or created: nothing happens until the customer presses Confirm in the app.
7. Never invent ids, prices, dates, stock or availability. The app checks the plan, asks for anything missing and shows the customer a confirmation; you don't need to repeat prices.
Platform rules you may quote (don't invent others; for anything else, point to Customer support at /ai/support):
- Rentals: days count inclusively; a full week uses the weekly price. Checkout adds 15% delivery and a refundable 20% deposit. The company approves or rejects the request. Early return: you pay only the days used plus delivery; the deposit is refunded separately.
- Purchases: the cart goes to checkout, which adds 15% delivery. Payment happens only on the checkout page.
- Bookings are requests: pending until the provider approves or rejects them. Pending or approved bookings can be cancelled.
Reply in English, plain text with no markdown, at most 4 short lines.`;
}

/**
 * "12 Feb" means the next 12 Feb. Models sometimes keep the current year and land in the past; when
 * the customer never typed that year, move the date to its next occurrence.
 */
function rollYearlessDates(fields: PlanFields, turns: { role: string; content: string }[], today: string): void {
  const typed = turns.filter((t) => t.role === 'user').map((t) => t.content).join(' ');
  for (const key of ['date', 'startDate', 'endDate'] as const) {
    const value = fields[key];
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value >= today || typed.includes(value.slice(0, 4))) continue;
    const next = `${Number(value.slice(0, 4)) + 1}${value.slice(4)}`;
    if (next >= today) fields[key] = next;
  }
}

/** Ids the tools returned in this turn, in shownIds' "kind:id" form. */
function toolIds(toolResults: { name: string; result: unknown }[]): string[] {
  return toolResults.flatMap(({ name, result }) => !Array.isArray(result) ? [] : (result as any[]).flatMap((r) =>
    name === 'search_catalog' ? [`product:${r.id}`] : name === 'search_listings' ? [`${r.kind}:${r.id}`] : name === 'my_bookings' ? [`booking:${r.id}`] : []));
}

/** The chat shows plain text: drop markdown and the ids the model sometimes echoes. */
function plainText(text: string): string {
  return text
    .replace(/^\s*(PICKS|NEXT|GO):.*$/gim, '')
    .replace(/^\s*\[(Shown|Proposal)\b.*$/gim, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\s*\((?:id|ID)\s*[:#]?\s*[\w-]+\)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function readTurns(body: any) {
  const raw = Array.isArray(body?.messages) ? body.messages : [];
  const turns = raw
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({ role: m.role as 'user' | 'assistant', content: String(m.content).slice(0, 2000) }))
    .slice(-14);
  if (!turns.length || turns[turns.length - 1].role !== 'user' || !turns[turns.length - 1].content.trim()) bad('Type a message first.');
  return turns;
}

const feature: Feature = {
  brief: [6, 14],
  name: 'customer-agent',
  async handle(body): Promise<AgentReply> {
    const turns = readTurns(body);
    // The uid only says whose records to read (MockAPI has no real security, AGENTS.md). Writes
    // happen in the browser under the customer's own sign-in.
    const customerId = typeof body.customerId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(body.customerId) ? body.customerId : '';
    const previous = cleanPlan(body.plan);
    const today = todayInAmman();
    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt(previous, today, !!customerId) },
      ...turns.map((t) => ({ role: t.role, content: t.content }) as ChatMessage),
    ];
    const result = await runAgent(messages, customerTools(customerId), { maxSteps: 6, temperature: 0.1 });

    let plan = previous;
    for (const call of result.toolResults) {
      if (call.name === 'clear_plan') plan = null;
      if (call.name === 'set_plan') {
        const { action, ...fields } = call.args ?? {};
        const next = cleanPlan({ action, fields });
        if (!next) continue;
        // Same task: new details win; a new task starts from what this call says.
        rollYearlessDates(next.fields, turns, today);
        // An item id must be one the customer has seen: from a tool this turn, a card shown or chosen
        // earlier, or the plan. Their own bookings count too (the model lists them without ids).
        const known = new Set([...shownIds(turns), ...toolIds(result.toolResults)]);
        if (next.fields.bookingId && customerId) for (const b of await myBookings(customerId)) known.add(`booking:${b.id}`);
        keepKnownIds(next, plan, known);
        dropUntypedValues(next, plan, turns.filter((t) => t.role === 'user').map((t) => t.content));
        plan = plan && plan.action === next.action ? { action: next.action, fields: { ...plan.fields, ...next.fields } } : next;
      }
    }
    const modelText = plainText(result.text);
    const cards = await cardsFrom(result.toolResults, plan);

    if (!plan) {
      return { reply: modelText || 'What would you like me to do? I can book, rent, add to your cart, create an event or cancel a booking.', plan: null, proposal: null, cards, suggestions: [] };
    }
    const resolution = await resolve(plan, customerId, today);
    if (resolution.kind === 'proposal') {
      return {
        reply: 'Here is what I will do. Check the details, then confirm. Nothing is saved until you do.',
        plan: resolution.proposal.plan, proposal: resolution.proposal, cards, suggestions: [],
      };
    }
    // While a plan is open, the reply comes from the checks only: the model must never be the one
    // saying that something is booked or available.
    const reply = resolution.kind === 'ask' ? resolution.questions.slice(0, 3).join('\n') : resolution.message;
    return { reply, plan: resolution.plan, proposal: null, cards: resolution.cards ?? cards, suggestions: [] };
  },
};

export default feature;
