// Everything linked to an event: rentals, orders and bookings (by eventId), with costs and suppliers.
// Used by the planner and event features (brief 1, 5, 16, 20, 25, 27, 28, 30).
import * as data from './data.ts';
import { bad } from './feature.ts';
import { companyNames, todayIso } from './tools.ts';

export interface EventInput {
  type: string;
  guests: number;
  date?: string;
  budget?: number;
  location?: string;
  venueArea?: number;
  style?: string;
  needs?: string;
  name?: string;
}

/** Validates the event form every planner feature shares. */
export function readEventInput(body: any): EventInput {
  const e = body?.event ?? {};
  const type = String(e.type ?? '').trim();
  if (!type) bad('Enter the event type (for example: conference, wedding, exhibition).');
  if (type.length > 80) bad('The event type is too long.');
  const guests = Number(e.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > 100_000) bad('Enter the number of guests as a whole number between 1 and 100,000.');
  let date: string | undefined;
  if (e.date) {
    date = String(e.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) bad('Enter a valid event date (YYYY-MM-DD).');
  }
  let budget: number | undefined;
  if (e.budget !== undefined && e.budget !== null && e.budget !== '') {
    budget = Number(e.budget);
    if (!Number.isFinite(budget) || budget < 0) bad('Enter a budget of 0 JOD or more.');
  }
  let venueArea: number | undefined;
  if (e.venueArea !== undefined && e.venueArea !== null && e.venueArea !== '') {
    venueArea = Number(e.venueArea);
    if (!Number.isFinite(venueArea) || venueArea <= 0 || venueArea > 100_000) bad('Enter the venue area in square metres (more than 0).');
  }
  const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined) || undefined;
  return { type, guests, date, budget, venueArea, location: clip(e.location, 120), style: clip(e.style, 120), needs: clip(e.needs, 600), name: clip(e.name, 120) };
}

export function describeEvent(e: EventInput): string {
  return [
    `Event type: ${e.type}`,
    e.name && `Name: ${e.name}`,
    `Guests: ${e.guests}`,
    e.date && `Date: ${e.date}`,
    e.budget !== undefined && `Budget: ${e.budget} JOD`,
    e.location && `Location: ${e.location}`,
    e.venueArea && `Venue area: ${e.venueArea} m²`,
    e.style && `Style: ${e.style}`,
    e.needs && `Needs: ${e.needs}`,
    `Today: ${todayIso()}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export interface Linked {
  rentals: any[];
  orders: any[];
  bookings: any[];
  spent: number;
  suppliers: { companyId: string; name: string; items: number; spent: number }[];
}

/** Rentals, orders and bookings that point at this event, with totals per supplier. */
export async function linkedToEvent(eventId: string): Promise<Linked> {
  const [rentals, orders, bookings, names] = await Promise.all([
    data.rentals().catch(() => []),
    data.orders().catch(() => []),
    data.bookings().catch(() => []),
    companyNames(),
  ]);
  const mine = <T extends Record<string, any>>(list: T[]) => list.filter((r) => String(r['eventId'] ?? '') === String(eventId));
  const r = mine(rentals).filter((x) => !['rejected', 'cancelled'].includes(x['status']));
  const o = mine(orders).filter((x) => x['status'] !== 'cancelled');
  const b = mine(bookings).filter((x) => !['rejected', 'cancelled'].includes(x['status']));
  const suppliers = new Map<string, { companyId: string; name: string; items: number; spent: number }>();
  const add = (companyId: string, amount: number) => {
    const key = String(companyId || 'unknown');
    const s = suppliers.get(key) ?? { companyId: key, name: names.get(key) || key, items: 0, spent: 0 };
    s.items++;
    s.spent += amount;
    suppliers.set(key, s);
  };
  for (const x of r) add(x['companyId'], Number(x['totalPrice']) || 0);
  for (const x of o) add(x['items']?.[0]?.companyId ?? x['companyId'], Number(x['totalPrice']) || 0);
  for (const x of b) add(x['providerId'], Number(x['price']) || 0);
  const spent = [...suppliers.values()].reduce((s, x) => s + x.spent, 0);
  return { rentals: r, orders: o, bookings: b, spent: Math.round(spent * 1000) / 1000, suppliers: [...suppliers.values()] };
}

/** One customer's events (Abdallah's booking-events resource, recordType "event"). */
export async function eventsOf(customerId: string): Promise<any[]> {
  if (!customerId || customerId.length > 128) bad('Log in to see your events.');
  return (await data.events()).filter((e) => String(e['customerId']) === customerId);
}

export async function eventById(id: string, customerId?: string): Promise<any> {
  const event = (await data.events()).find((e) => String(e['id']) === String(id));
  if (!event) bad('That event was not found.');
  if (customerId && String(event['customerId']) !== customerId) bad('That event belongs to another account.');
  return event;
}
