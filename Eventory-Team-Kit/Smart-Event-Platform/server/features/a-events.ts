// Brief 25, 26, 27, 28, 30: event dashboard, team plan, multi-event view, alerts and post-event report. Agent A.
// Numbers and checks come from event-insights.ts (pure); the model only writes advice on top of them.
import type { Feature } from '../core/feature.ts';
import { bad, email, int, money, text } from '../core/feature.ts';
import * as data from '../core/data.ts';
import { describeEvent, eventById, linkedToEvent, readEventInput } from '../core/event-context.ts';
import { alerts, conflicts, linksFor, reportMetrics, snapshot, type CustomerRecords, type EventLinks } from '../core/event-insights.ts';
import { askJson, MODELS, parseJson } from '../core/llm.ts';
import { todayIso } from '../core/tools.ts';
import { JSON_ONLY } from './a-planner-common.ts';

/** Pages the advice may link to; anything else is dropped. */
const LINKS: Record<string, string> = {
  '/venues': 'Book a venue',
  '/catering': 'Book catering',
  '/services': 'Book a service',
  '/ai/shopping-assistant': 'Find equipment',
  '/ai/compare': 'Compare offers',
  '/ai/plan/budget': 'Plan the budget',
  '/ai/plan/schedule': 'Build the schedule',
  '/ai/plan/risks': 'Plan for risks',
  '/ai/plan/feasibility': 'Check feasibility',
  '/ai/events/team': 'Split the work with your team',
  '/account/rentals': 'My rentals',
  '/account/bookings': 'My bookings',
};
const MONEY = 'Amounts are in JOD (Jordanian dinar): write "JOD", never "$".';
const linkList = Object.entries(LINKS).map(([path, label]) => `${path} (${label})`).join(', ');

function customerId(body: any): string {
  const id = typeof body?.customerId === 'string' ? body.customerId.trim() : '';
  if (!id || id.length > 128) bad('Log in to see your events.');
  return id;
}

async function recordsOf(id: string): Promise<CustomerRecords> {
  const [events, rentals, bookings, orders] = await Promise.all([data.events(), data.rentals().catch(() => []), data.bookings().catch(() => []), data.orders().catch(() => [])]);
  const mine = (list: any[]) => list.filter((r) => String(r.customerId) === id);
  return { events: mine(events), rentals: mine(rentals), bookings: mine(bookings), orders: mine(orders) };
}

async function productNames(): Promise<Map<string, string>> {
  const products = await data.customerProducts().catch(() => []);
  return new Map(products.map((p: any) => [String(p.id), String(p.name)]));
}

/**
 * The model sometimes puts its list inside the summary string, e.g.
 * `... pending.','steps': [{...}]}{` or a whole JSON object. Pull the list out and clean the summary.
 */
function unnest<T>(summary: unknown, key: string, list: T[] | undefined): { summary: string; list: T[] } {
  let text = typeof summary === 'string' ? summary : '';
  let items = Array.isArray(list) ? list : [];
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    try {
      const inner = parseJson<Record<string, unknown>>(trimmed);
      if (!items.length && Array.isArray(inner[key])) items = inner[key] as T[];
      return { summary: typeof inner['summary'] === 'string' ? (inner['summary'] as string) : '', list: items };
    } catch {
      /* fall through to the search below */
    }
  }
  const at = text.search(new RegExp(`["']${key}["']\\s*:`));
  if (at >= 0) {
    const open = text.indexOf('[', at);
    let depth = 0;
    let close = -1;
    for (let i = open; open >= 0 && i < text.length; i++) {
      if (text[i] === '[') depth++;
      else if (text[i] === ']' && --depth === 0) {
        close = i;
        break;
      }
    }
    if (!items.length && open >= 0 && close > open) {
      try {
        const parsed = JSON.parse(text.slice(open, close + 1));
        if (Array.isArray(parsed)) items = parsed as T[];
      } catch {
        /* leave the list empty */
      }
    }
    text = text.slice(0, at).replace(/["',\s]+$/, '');
  }
  return { summary: text.trim(), list: items };
}

interface Step {
  step: string;
  why: string;
  link?: string;
}

const cleanSteps = (steps: Step[] | undefined) =>
  (steps ?? [])
    .filter((s) => s && s.step)
    .slice(0, 6)
    .map((s) => ({ step: s.step, why: s.why ?? '', link: s.link && LINKS[s.link] ? s.link : undefined, linkLabel: s.link && LINKS[s.link] ? LINKS[s.link] : undefined }));

const dashboard: Feature = {
  brief: [25],
  name: 'event-dashboard',
  async handle(body) {
    const id = customerId(body);
    const records = await recordsOf(id);
    if (!records.events.length) return { events: [], selected: null };
    const eventId = typeof body.eventId === 'string' && body.eventId ? body.eventId : records.events[0].id;
    const event = records.events.find((e) => String(e.id) === String(eventId));
    if (!event) bad('That event was not found in your account.');
    const links = linksFor(event, records);
    const snap = snapshot(event, links, todayIso());
    const names = await productNames();
    const advice = await askJson<{ summary: string; steps: Step[] }>(
      [
        {
          role: 'system',
          content:
            'You are an event coordinator. From the event status, write a short status summary and the next steps in priority order. ' +
            `Each step may link to one of these pages: ${linkList}. Use exact numbers from the status; do not invent bookings. ` +
            `${MONEY} ${JSON_ONLY} Shape: {"summary": string (2 sentences), "steps": [{"step": string, "why": string, "link": string}] (3-5)}`,
        },
        { role: 'user', content: JSON.stringify({ today: todayIso(), event: { name: snap.name, type: snap.type, date: snap.date, guests: snap.guests, location: snap.location, description: String(event.description ?? '').slice(0, 600) }, status: snap }) },
      ],
      { model: MODELS.agent, maxTokens: 2500 },
    );
    const fixed = unnest(advice.summary, 'steps', advice.steps);
    advice.summary = fixed.summary;
    advice.steps = fixed.list;
    return {
      events: records.events.map((e) => ({ id: String(e.id), name: String(e.name || 'Untitled event'), date: e.date ?? null })),
      selected: {
        ...snap,
        summary: advice.summary ?? '',
        steps: cleanSteps(advice.steps),
        items: [
          ...links.rentals.map((r) => ({ kind: 'rental', label: `${r.quantity} × ${names.get(String(r.productId)) || 'item'}`, dates: `${r.startDate} → ${r.endDate}`, status: r.status, amount: Number(r.totalPrice) || 0, link: `/account/rentals/${r.id}` })),
          ...links.rentalsAroundDate.map((r) => ({ kind: 'rental around this date', label: `${r.quantity} × ${names.get(String(r.productId)) || 'item'}`, dates: `${r.startDate} → ${r.endDate}`, status: r.status, amount: Number(r.totalPrice) || 0, link: `/account/rentals/${r.id}` })),
          ...links.bookings.map((b) => ({ kind: `${b.bookingType || 'service'} booking`, label: String(b.bookingType || 'Booking'), dates: `${b.date} ${b.time ?? ''}`.trim(), status: b.status, amount: Number(b.price) || 0, link: '/account/bookings' })),
          ...links.orders.map((o) => ({ kind: 'order', label: `Order ${o.id}`, dates: String(o.createdAt ?? '').slice(0, 10), status: o.status, amount: Number(o.totalPrice) || 0, link: `/account/orders/${o.id}` })),
        ],
      },
    };
  },
};

const multiEvent: Feature = {
  brief: [27],
  name: 'multi-event',
  async handle(body) {
    const id = customerId(body);
    const records = await recordsOf(id);
    const today = todayIso();
    const linksById = new Map<string, EventLinks>();
    const snaps = records.events.map((e) => {
      const links = linksFor(e, records);
      linksById.set(String(e.id), links);
      return snapshot(e, links, today);
    });
    snaps.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
    const clashes = conflicts(snaps, linksById);
    const upcoming = snaps.filter((s) => s.phase !== 'past');
    const totals = {
      events: snaps.length,
      upcoming: upcoming.length,
      budget: upcoming.reduce((s, x) => s + (x.budget ?? 0), 0),
      spent: Math.round(upcoming.reduce((s, x) => s + x.spent, 0) * 1000) / 1000,
      guests: upcoming.reduce((s, x) => s + x.guests, 0),
      averageReadiness: upcoming.length ? Math.round(upcoming.reduce((s, x) => s + x.readiness, 0) / upcoming.length) : null,
    };
    if (!upcoming.length) return { events: snaps, conflicts: clashes, totals, summary: '', priorities: [] };
    const advice = await askJson<{ summary: string; priorities: { eventId: string; action: string; link?: string }[] }>(
      [
        {
          role: 'system',
          content:
            'You manage several events for one customer. Say which event needs attention first and why, using the readiness checklists, dates, budgets and conflicts. ' +
            `Each priority may link to one of these pages: ${linkList}. ` +
            `${MONEY} ${JSON_ONLY} Shape: {"summary": string (2-3 sentences), "priorities": [{"eventId": string, "action": string, "link": string}] (one per event that needs work, most urgent first, at most 6)}`,
        },
        { role: 'user', content: JSON.stringify({ today, events: upcoming.map((s) => ({ id: s.id, name: s.name, date: s.date, daysToGo: s.daysToGo, budget: s.budget, spent: s.spent, readiness: s.readiness, missing: s.checklist.filter((c) => !c.done).map((c) => c.label) })), conflicts: clashes, totals }) },
      ],
      { model: MODELS.agent, maxTokens: 2500 },
    );
    const fixedM = unnest(advice.summary, 'priorities', advice.priorities);
    advice.summary = fixedM.summary;
    advice.priorities = fixedM.list;
    const ids = new Set(snaps.map((s) => s.id));
    return {
      events: snaps,
      conflicts: clashes,
      totals,
      summary: advice.summary ?? '',
      priorities: (advice.priorities ?? [])
        .filter((p) => p && ids.has(String(p.eventId)) && p.action)
        .slice(0, 6)
        .map((p) => ({ eventId: String(p.eventId), eventName: snaps.find((s) => s.id === String(p.eventId))!.name, action: p.action, link: p.link && LINKS[p.link] ? p.link : undefined, linkLabel: p.link && LINKS[p.link] ? LINKS[p.link] : undefined })),
    };
  },
};

const notifications: Feature = {
  brief: [28],
  name: 'notifications',
  async handle(body) {
    const id = customerId(body);
    const [records, names] = await Promise.all([recordsOf(id), productNames()]);
    return { alerts: alerts(records, todayIso(), names), checkedAt: new Date().toISOString() };
  },
};

const FULFILLED = new Set(['delivered', 'returned', 'returnedEarly', 'completed']);
const DECLINED = new Set(['rejected', 'cancelled']);

interface SupplierPerformance {
  companyId: string;
  name: string;
  items: number;
  spent: number;
  fulfilled: number;
  declined: number;
  open: number;
  deliveryRejections: number;
  rating: number | null;
}

/**
 * Brief 30: the facts of one saved event, read from the platform instead of typed in. The plan (type, guests,
 * budget, date) comes from the event record; the spend and supplier performance from the rentals, orders and
 * bookings linked to it; the notes from the event, the booking requests and the customer's own reviews.
 */
async function eventFacts(eventId: string, customer: string) {
  const event = await eventById(eventId, customer);
  const [linked, rentals, orders, bookings, reviews, names] = await Promise.all([
    linkedToEvent(eventId),
    data.rentals().catch(() => []),
    data.orders().catch(() => []),
    data.bookings().catch(() => []),
    data.reviews().catch(() => []),
    productNames(),
  ]);
  const ofEvent = <T extends Record<string, any>>(list: T[]) => list.filter((r) => String(r['eventId'] ?? '') === String(eventId));
  const myReviews = (reviews as any[]).filter((r) => String(r.customerId) === customer);
  const reviewOf = (targetType: string, targetId: unknown) =>
    myReviews.find((r) => r.targetType === targetType && String(r.targetId) === String(targetId));
  const perf = new Map<string, SupplierPerformance & { ratings: number[] }>();
  for (const s of linked.suppliers) perf.set(s.companyId, { ...s, fulfilled: 0, declined: 0, open: 0, deliveryRejections: 0, rating: null, ratings: [] });
  const notes: string[] = [];
  const track = (companyId: unknown, status: string, delivery: any, review: any, fallbackName: string) => {
    const key = String(companyId || 'unknown');
    const p = perf.get(key) ?? { companyId: key, name: fallbackName, items: 0, spent: 0, fulfilled: 0, declined: 0, open: 0, deliveryRejections: 0, rating: null, ratings: [] };
    if (FULFILLED.has(status)) p.fulfilled++;
    else if (DECLINED.has(status)) p.declined++;
    else p.open++;
    if (Array.isArray(delivery?.rejected)) p.deliveryRejections += delivery.rejected.length;
    if (review && Number(review.rating)) p.ratings.push(Number(review.rating));
    perf.set(key, p);
  };
  for (const r of ofEvent(rentals as any[])) {
    const review = reviewOf('product', r.productId);
    track(r.companyId, r.status, r.delivery, review, r.companyId);
    if (review?.review) notes.push(`Review of ${names.get(String(r.productId)) || 'a rented item'} (${review.rating}/5): ${String(review.review).slice(0, 200)}`);
  }
  for (const o of ofEvent(orders as any[])) {
    const first = o.items?.[0];
    const review = first ? reviewOf('product', first.productId) : undefined;
    track(first?.companyId ?? o.companyId, o.status, o.delivery, review, first?.companyId ?? 'unknown');
    if (review?.review) notes.push(`Review of ${first?.productName || 'a bought item'} (${review.rating}/5): ${String(review.review).slice(0, 200)}`);
  }
  for (const b of ofEvent(bookings as any[])) {
    const review = reviewOf(String(b.bookingType), b.itemId);
    track(b.providerId, b.status, null, review, b.providerId);
    if (b.details?.notes) notes.push(`Booking note (${b.bookingType}): ${String(b.details.notes).slice(0, 200)}`);
    if (review?.review) notes.push(`Review of the ${b.bookingType} (${review.rating}/5): ${String(review.review).slice(0, 200)}`);
  }
  const description = String(event.description ?? '').trim();
  if (description) notes.unshift(`Event description: ${description.slice(0, 400)}`);
  const suppliers: SupplierPerformance[] = [...perf.values()].map(({ ratings, ...p }) => ({
    ...p,
    // Show names, never raw ids (dashboard rule): a supplier with no company record is labelled as such.
    name: p.name && p.name !== p.companyId ? p.name : 'Supplier no longer listed',
    rating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
  }));
  const guests = Number(event.attendees);
  const budget = Number(event.budget);
  return {
    event: {
      id: String(event.id),
      name: String(event.name ?? ''),
      type: String(event.type ?? ''),
      guests: Number.isInteger(guests) && guests > 0 ? guests : null,
      budget: Number.isFinite(budget) && budget > 0 ? budget : null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(event.date ?? '')) ? String(event.date) : '',
    },
    recordedSpend: linked.spent,
    suppliers,
    notes: notes.slice(0, 12),
  };
}

const postEventFacts: Feature = {
  brief: [30],
  name: 'post-event-facts',
  async handle(body) {
    const id = customerId(body);
    const eventId = typeof body?.eventId === 'string' ? body.eventId.trim() : '';
    if (!eventId) bad('Choose one of your events.');
    return eventFacts(eventId, id);
  },
};

const postEvent: Feature = {
  brief: [30],
  name: 'post-event-report',
  async handle(body) {
    const event = readEventInput(body);
    const a = body?.actual ?? {};
    const actualGuests = int(a.guests, 'the number of guests who came', { required: true, min: 0, max: 100_000 })!;
    const actualSpend = money(a.spend, 'what you spent in total', { required: true })!;
    const rating = int(a.rating, 'a satisfaction rating', { required: true, min: 1, max: 5 })!;
    const wentWell = text(a.wentWell, 'what went well', { required: false, max: 1000 });
    const wentWrong = text(a.wentWrong, 'what went wrong', { required: false, max: 1000 });
    // With a saved event, the plan, the suppliers, their performance and the notes come from the platform.
    let suppliers: SupplierPerformance[] = [];
    let notes: string[] = [];
    let recordedSpend: number | null = null;
    if (typeof body.eventId === 'string' && body.eventId) {
      const facts = await eventFacts(body.eventId, customerId(body));
      if (facts.event.guests) event.guests = facts.event.guests;
      if (facts.event.budget) event.budget = facts.event.budget;
      if (facts.event.type) event.type = facts.event.type;
      if (facts.event.date) event.date = facts.event.date;
      suppliers = facts.suppliers;
      notes = facts.notes;
      recordedSpend = facts.recordedSpend;
    }
    const metrics = reportMetrics({ plannedGuests: event.guests, actualGuests, budget: event.budget ?? null, actualSpend, rating });
    const report = await askJson<{ summary: string; highlights: string[]; issues: string[]; lessons: string[]; nextTime: string[] }>(
      [
        {
          role: 'system',
          content:
            'You write short post-event reports. Judge the event from the numbers and the organiser notes; quote the exact numbers given and never invent new ones. ' +
            `${MONEY} ${JSON_ONLY} Shape: {"summary": string (3 sentences), "highlights": [string] (2-4), "issues": [string] (0-4), "lessons": [string] (2-4), "nextTime": [string] (3-5 concrete actions for the next event)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\nActual guests: ${actualGuests}\nActual spend: ${actualSpend} JOD\nSatisfaction: ${rating}/5\nMetrics: ${JSON.stringify(metrics)}\nRecorded on Eventory for this event: ${recordedSpend ?? 'not linked'} JOD\nSuppliers (fulfilled/declined/open records, delivery rejections, the customer's rating): ${JSON.stringify(suppliers)}\nCustomer notes and reviews: ${JSON.stringify(notes)}\nWent well: ${wentWell || '-'}\nWent wrong: ${wentWrong || '-'}` },
      ],
      { model: MODELS.agent, maxTokens: 3000 },
    );
    const list = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, n) : []);
    return {
      metrics: { ...metrics, plannedGuests: event.guests, actualGuests, budget: event.budget ?? null, actualSpend, rating },
      suppliers,
      notes,
      recordedSpend,
      summary: report.summary ?? '',
      highlights: list(report.highlights, 4),
      issues: list(report.issues, 4),
      lessons: list(report.lessons, 4),
      nextTime: list(report.nextTime, 5),
    };
  },
};

const ROLES = ['lead', 'logistics', 'suppliers', 'guests', 'marketing', 'finance', 'tech', 'catering', 'other'];

const teamPlan: Feature = {
  brief: [26],
  name: 'team-plan',
  async handle(body) {
    const event = readEventInput(body);
    const raw = Array.isArray(body?.members) ? body.members : [];
    if (!raw.length) bad('Add at least one team member.');
    if (raw.length > 12) bad('Add at most 12 team members.');
    const members = raw.map((m: any, i: number) => {
      const name = text(m?.name, `the name of member ${i + 1}`, { required: true, max: 60 });
      const role = String(m?.role ?? '').toLowerCase();
      if (!ROLES.includes(role)) bad(`Pick a role for ${name}.`);
      const mail = m?.email ? email(m.email, `${name}'s email`) : undefined;
      return { name, role, email: mail };
    });
    const names = new Set(members.map((m: any) => m.name.toLowerCase()));
    if (names.size !== members.length) bad('Each team member needs a different name.');
    const plan = await askJson<{ tasks: { task: string; owner: string; daysBefore: number; priority: 'high' | 'medium' | 'low' }[]; tips: string[] }>(
      [
        {
          role: 'system',
          content:
            'You split event preparation across a team. Give each member tasks that fit their role, balanced so nobody is overloaded; every member gets at least one task. ' +
            'daysBefore is how many days before the event the task is due (0 = on the day). Owner must be one of the member names exactly. ' +
            `${MONEY} ${JSON_ONLY} Shape: {"tasks": [{"task": string, "owner": string, "daysBefore": integer, "priority": "high"|"medium"|"low"}] (10-20), "tips": [string] (2-3 about working together)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\nTeam: ${JSON.stringify(members.map((m: any) => ({ name: m.name, role: m.role })))}` },
      ],
      { model: MODELS.agent, maxTokens: 4000 },
    );
    const byName = new Map(members.map((m: any) => [m.name.toLowerCase(), m.name]));
    const day = (n: number) => {
      if (!event.date) return null;
      const d = new Date(`${event.date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() - n);
      return d.toISOString().slice(0, 10);
    };
    const tasks = (plan.tasks ?? [])
      .filter((t) => t && t.task && byName.has(String(t.owner).toLowerCase()))
      .slice(0, 20)
      .map((t) => {
        const daysBefore = Math.max(0, Math.min(365, Math.round(Number(t.daysBefore) || 0)));
        return { task: t.task, owner: byName.get(String(t.owner).toLowerCase())!, daysBefore, due: day(daysBefore), priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium' };
      })
      .sort((a, b) => b.daysBefore - a.daysBefore);
    return { members, tasks, tips: Array.isArray(plan.tips) ? plan.tips.slice(0, 3) : [] };
  },
};

export default [dashboard, multiEvent, notifications, postEventFacts, postEvent, teamPlan];
