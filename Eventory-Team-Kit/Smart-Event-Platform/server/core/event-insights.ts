// Pure calculations behind the event features (brief 25, 27, 28, 30). Agent A.
// No fetching and no model calls here, so the rules can be checked with plain arrays.

const DAY = 86_400_000;
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Whole days from `today` to `date` (negative when past), or null without a valid date. */
export function daysBetween(today: string, date: unknown): number | null {
  if (!isDate(date)) return null;
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
}

const ACTIVE_RENTAL = ['pending', 'approved', 'delivered'];
const ACTIVE_BOOKING = ['pending', 'approved', 'completed'];

export interface CustomerRecords {
  events: any[];
  rentals: any[];
  bookings: any[];
  orders: any[];
}

export interface EventLinks {
  /** Rentals with this eventId. */
  rentals: any[];
  /** The customer's rentals without an eventId whose period covers the event date. */
  rentalsAroundDate: any[];
  bookings: any[];
  orders: any[];
}

/** Records that belong to one event. Rentals rarely carry an eventId yet, so the ones around the date are listed apart. */
export function linksFor(event: any, records: CustomerRecords): EventLinks {
  const id = String(event.id);
  const date = event.date;
  const rentals = records.rentals.filter((r) => String(r.eventId ?? '') === id && r.status !== 'cancelled' && r.status !== 'rejected');
  const rentalsAroundDate = isDate(date)
    ? records.rentals.filter((r) => !r.eventId && ACTIVE_RENTAL.includes(r.status) && isDate(r.startDate) && isDate(r.endDate) && r.startDate <= date && date <= r.endDate)
    : [];
  const bookings = records.bookings.filter((b) => String(b.eventId ?? '') === id && b.status !== 'cancelled' && b.status !== 'rejected');
  const orders = records.orders.filter((o) => String(o.eventId ?? '') === id && o.status !== 'cancelled');
  return { rentals, rentalsAroundDate, bookings, orders };
}

export interface ChecklistItem {
  key: string;
  label: string;
  done: boolean;
  /** Where to fix it. */
  link: string;
}

export interface EventSnapshot {
  id: string;
  name: string;
  type: string;
  date: string | null;
  location: string;
  guests: number;
  daysToGo: number | null;
  phase: 'undated' | 'planning' | 'this week' | 'today' | 'past';
  budget: number | null;
  spent: number;
  remaining: number | null;
  overBudget: boolean;
  counts: { rentals: number; rentalsAroundDate: number; bookings: number; orders: number; pending: number };
  bookingTypes: string[];
  checklist: ChecklistItem[];
  readiness: number;
}

/** Status of one event: money, what is booked, a readiness checklist and score. */
export function snapshot(event: any, links: EventLinks, today: string): EventSnapshot {
  const daysToGo = daysBetween(today, event.date);
  const phase: EventSnapshot['phase'] = daysToGo === null ? 'undated' : daysToGo < 0 ? 'past' : daysToGo === 0 ? 'today' : daysToGo <= 7 ? 'this week' : 'planning';
  const spent = round(
    links.rentals.reduce((s, r) => s + (Number(r.totalPrice) || 0), 0) +
      links.bookings.reduce((s, b) => s + (Number(b.price) || 0), 0) +
      links.orders.reduce((s, o) => s + (Number(o.totalPrice) || 0), 0),
  );
  const budgetNum = Number(event.budget);
  const budget = Number.isFinite(budgetNum) && budgetNum > 0 ? budgetNum : null;
  const guests = Number(event.attendees ?? event.guests) || 0;
  const bookingTypes = [...new Set(links.bookings.map((b) => String(b.bookingType ?? '')).filter(Boolean))];
  const pending = [...links.rentals, ...links.bookings].filter((x) => x.status === 'pending').length;
  const equipment = links.rentals.length + links.rentalsAroundDate.length + links.orders.length;
  const id = String(event.id);
  const checklist: ChecklistItem[] = [
    { key: 'date', label: 'Date set', done: daysToGo !== null, link: `/events/${id}` },
    { key: 'budget', label: 'Budget set', done: budget !== null, link: `/events/${id}` },
    { key: 'venue', label: 'Venue booked', done: bookingTypes.includes('venue'), link: '/venues' },
    ...(guests >= 20 ? [{ key: 'catering', label: 'Catering booked', done: bookingTypes.includes('catering'), link: '/catering' }] : []),
    { key: 'equipment', label: 'Equipment rented or ordered', done: equipment > 0, link: '/ai/shopping-assistant' },
    { key: 'confirmed', label: 'Every supplier confirmed', done: pending === 0 && links.rentals.length + links.bookings.length > 0, link: '/account/bookings' },
    { key: 'withinBudget', label: 'Within budget', done: budget === null ? false : spent <= budget, link: '/ai/plan/budget' },
  ];
  const readiness = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);
  return {
    id,
    name: String(event.name || 'Untitled event'),
    type: String(event.type || ''),
    date: isDate(event.date) ? event.date : null,
    location: typeof event.location === 'string' ? event.location : '',
    guests,
    daysToGo,
    phase,
    budget,
    spent,
    remaining: budget === null ? null : round(budget - spent),
    overBudget: budget !== null && spent > budget,
    counts: { rentals: links.rentals.length, rentalsAroundDate: links.rentalsAroundDate.length, bookings: links.bookings.length, orders: links.orders.length, pending },
    bookingTypes,
    checklist,
    readiness,
  };
}

export interface Conflict {
  kind: 'same day' | 'back to back' | 'shared rental';
  events: string[];
  detail: string;
}

/** Clashes between a customer's upcoming events. */
export function conflicts(snaps: EventSnapshot[], linksById: Map<string, EventLinks>): Conflict[] {
  const upcoming = snaps.filter((s) => s.date && s.daysToGo !== null && s.daysToGo >= 0).sort((a, b) => a.date!.localeCompare(b.date!));
  const out: Conflict[] = [];
  for (let i = 0; i < upcoming.length; i++) {
    for (let j = i + 1; j < upcoming.length; j++) {
      const a = upcoming[i];
      const b = upcoming[j];
      const gap = daysBetween(a.date!, b.date!)!;
      if (gap === 0) out.push({ kind: 'same day', events: [a.id, b.id], detail: `"${a.name}" and "${b.name}" are both on ${a.date}.` });
      else if (gap === 1) out.push({ kind: 'back to back', events: [a.id, b.id], detail: `"${b.name}" is the day after "${a.name}"; plan returns and set-up times carefully.` });
      // The same rental record counted for two events (a rental around both dates).
      const ra = linksById.get(a.id)?.rentalsAroundDate ?? [];
      const rb = new Set((linksById.get(b.id)?.rentalsAroundDate ?? []).map((r) => String(r.id)));
      const shared = ra.filter((r) => rb.has(String(r.id)));
      if (shared.length) out.push({ kind: 'shared rental', events: [a.id, b.id], detail: `${shared.length} rental(s) cover both "${a.name}" and "${b.name}"; make sure the quantity is enough for both.` });
    }
  }
  return out;
}

export interface Alert {
  /** Stable, so the browser can remember which ones were read. */
  id: string;
  level: 'urgent' | 'warning' | 'info';
  title: string;
  detail: string;
  link: string;
  date: string;
}

const LEVEL_ORDER = { urgent: 0, warning: 1, info: 2 } as const;

/** Reminders and warnings from the customer's own records. No model involved. */
export function alerts(records: CustomerRecords, today: string, productNames: Map<string, string> = new Map()): Alert[] {
  const out: Alert[] = [];
  const item = (r: any) => `${r.quantity ?? ''} × ${productNames.get(String(r.productId)) || 'item'}`.trim();
  for (const r of records.rentals) {
    const toStart = daysBetween(today, r.startDate);
    const toEnd = daysBetween(today, r.endDate);
    const link = `/account/rentals/${r.id}`;
    if (r.status === 'delivered' && toEnd !== null && toEnd < 0)
      out.push({ id: `rental-overdue:${r.id}`, level: 'urgent', title: 'Rental return overdue', detail: `${item(r)} was due back on ${r.endDate}.`, link, date: r.endDate });
    else if ((r.status === 'delivered' || r.status === 'approved') && toEnd !== null && toEnd >= 0 && toEnd <= 2)
      out.push({ id: `rental-return:${r.id}`, level: 'warning', title: toEnd === 0 ? 'Rental return due today' : `Rental return due in ${toEnd} day${toEnd === 1 ? '' : 's'}`, detail: `${item(r)}, due back ${r.endDate}.`, link, date: r.endDate });
    if (r.status === 'pending' && toStart !== null && toStart >= 0 && toStart <= 3)
      out.push({ id: `rental-pending:${r.id}`, level: 'warning', title: 'Rental still waiting for approval', detail: `${item(r)} starts ${r.startDate} and the company has not approved it yet.`, link, date: r.startDate });
    if (r.status === 'rejected' && toStart !== null && toStart >= 0)
      out.push({ id: `rental-rejected:${r.id}`, level: 'warning', title: 'Rental request rejected', detail: `${item(r)} for ${r.startDate} was rejected. Compare other offers for the same dates.`, link: '/ai/compare', date: r.startDate });
    if (r.status === 'approved' && toStart !== null && toStart >= 0 && toStart <= 1)
      out.push({ id: `rental-delivery:${r.id}`, level: 'info', title: toStart === 0 ? 'Rental delivery today' : 'Rental delivery tomorrow', detail: `${item(r)} arrives ${r.startDate}.`, link, date: r.startDate });
  }
  for (const b of records.bookings) {
    const toDate = daysBetween(today, b.date);
    if (b.status === 'pending' && toDate !== null && toDate >= 0 && toDate <= 7)
      out.push({ id: `booking-pending:${b.id}`, level: toDate <= 2 ? 'urgent' : 'warning', title: `${cap(b.bookingType || 'booking')} booking not confirmed`, detail: `Your booking on ${b.date} is still pending.`, link: '/account/bookings', date: b.date });
  }
  for (const e of records.events) {
    const toDate = daysBetween(today, e.date);
    if (toDate === null || toDate < 0) continue;
    const links = linksFor(e, records);
    const snap = snapshot(e, links, today);
    const name = snap.name;
    if (toDate <= 14 && !snap.bookingTypes.includes('venue'))
      out.push({ id: `event-novenue:${e.id}`, level: toDate <= 3 ? 'urgent' : 'warning', title: 'No venue booked', detail: `"${name}" is on ${e.date} and has no venue booking.`, link: '/venues', date: e.date });
    if (snap.overBudget)
      out.push({ id: `event-budget:${e.id}:${snap.spent}`, level: 'warning', title: 'Over budget', detail: `"${name}" has ${snap.spent} JOD booked against a ${snap.budget} JOD budget.`, link: '/ai/plan/budget', date: e.date });
    if (toDate <= 7)
      out.push({ id: `event-soon:${e.id}`, level: 'info', title: toDate === 0 ? 'Your event is today' : `Your event is in ${toDate} day${toDate === 1 ? '' : 's'}`, detail: `"${name}" is ${snap.readiness}% ready.`, link: '/ai/events', date: e.date });
  }
  return out.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.date.localeCompare(b.date));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface ReportInput {
  plannedGuests: number;
  actualGuests: number;
  budget: number | null;
  actualSpend: number;
  rating: number;
}

/** Numbers for the post-event report. */
export function reportMetrics(r: ReportInput) {
  const attendanceRate = r.plannedGuests > 0 ? Math.round((r.actualGuests / r.plannedGuests) * 100) : null;
  const costPerGuest = r.actualGuests > 0 ? round(r.actualSpend / r.actualGuests) : null;
  const budgetVariance = r.budget === null ? null : round(r.actualSpend - r.budget);
  const budgetVariancePct = r.budget ? Math.round(((r.actualSpend - r.budget) / r.budget) * 100) : null;
  // Score out of 100: satisfaction 50%, attendance 25%, budget 25%.
  const attendancePart = attendanceRate === null ? 0.5 : Math.min(attendanceRate, 100) / 100;
  const budgetPart = budgetVariancePct === null ? 0.5 : budgetVariancePct <= 0 ? 1 : Math.max(0, 1 - budgetVariancePct / 50);
  const score = Math.round(((r.rating - 1) / 4) * 50 + attendancePart * 25 + budgetPart * 25);
  return { attendanceRate, costPerGuest, budgetVariance, budgetVariancePct, score };
}
