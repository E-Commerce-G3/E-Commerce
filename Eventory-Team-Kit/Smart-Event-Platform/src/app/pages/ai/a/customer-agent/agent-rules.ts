// AI customer agent (Agent B, 2026-12-10): the rules every proposed action is checked against.
// Pure functions with no imports, so the AI server (Node) and the Angular executor share one copy.
// They mirror the owners' own rules; agent-rules.spec.ts checks them against the originals:
// - bookings: BookingRequest.checkRequest / price (pages/booking-flow) and booking-rules.ts
// - rentals: quoteRental in services/rental-rules.ts (15% delivery fee from delivery-pricing.ts)
// - events: the Create Event form (pages/events/create-event)

export type AgentAction = 'book' | 'rent' | 'buy' | 'create_event' | 'cancel_booking';
export const AGENT_ACTIONS: readonly AgentAction[] = ['book', 'rent', 'buy', 'create_event', 'cancel_booking'];
export type BookingKind = 'service' | 'venue' | 'catering';

/** What the agent has understood so far. Every field is optional until the action needs it. */
export interface PlanFields {
  kind?: BookingKind;
  itemId?: string;
  packageId?: string;
  date?: string;
  time?: string;
  guests?: number;
  eventType?: string;
  serviceType?: string;
  location?: string;
  notes?: string;
  menuItems?: string[];
  eventId?: string;
  productId?: string;
  quantity?: number;
  startDate?: string;
  endDate?: string;
  name?: string;
  budget?: number;
  description?: string;
  bookingId?: string;
}

export interface AgentPlan {
  action: AgentAction;
  fields: PlanFields;
}

export interface ProposalLine {
  label: string;
  value: string;
}

/** A checked action, ready for the customer to confirm. Nothing is written before Confirm. */
export interface AgentProposal {
  action: AgentAction;
  title: string;
  lines: ProposalLine[];
  /** What the customer pays (JOD), when there is a price. */
  total?: number;
  totalLabel?: string;
  /** Shown under the summary, e.g. "Payment happens on the next page." */
  note?: string;
  confirmLabel: string;
  /** True when Confirm hands over to a payment page instead of writing. */
  handsOverToPayment: boolean;
  plan: AgentPlan;
}

// ---- Values the owners' forms accept ----

export const VENUE_EVENT_TYPES = ['Wedding', 'Engagement', 'Conference', 'Birthday', 'Graduation', 'Corporate event', 'Other'];
export const CATERING_SERVICE_TYPES = ['Buffet', 'Plated meals', 'Sweets and desserts', 'Coffee and hospitality', 'Drinks', 'Other'];
export const DELIVERY_SHARE_RATE = 0.15;
export const RENTAL_DEPOSIT_RATE = 0.2;
const FILS = 1000;
const DAY_MS = 86_400_000;

// ---- Dates ----

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function isClockTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Today in Jordan (the booking form's rule), as YYYY-MM-DD. */
export function todayInAmman(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Amman', dateStyle: 'short' }).format(now);
}

/** "Tue, 19 Jan 2027". */
export function dayLabel(date: string): string {
  return isCalendarDate(date)
    ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(`${date}T00:00:00Z`))
    : date;
}

/** Inclusive day count (20–22 Dec = 3), or 0 when the range is invalid. */
export function rentalDays(start: string, end: string): number {
  if (!isCalendarDate(start) || !isCalendarDate(end) || end < start) return 0;
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
}

// ---- Listing helpers (same as pages/booking-flow/booking-rules.ts) ----

export function availableOn(availability: unknown, date: string): boolean {
  if (!Array.isArray(availability)) return false;
  return availability.some((entry: unknown) => {
    if (entry === date) return true;
    if (!entry || typeof entry !== 'object' || !('date' in entry)) return false;
    return (entry as { date: unknown }).date === date
      && (!('available' in entry) || (entry as { available: unknown }).available !== false);
  });
}

export function upcomingDates(availability: unknown, today: string): string[] {
  if (!Array.isArray(availability)) return [];
  const dates = availability.flatMap((entry: unknown) => {
    if (typeof entry === 'string') return [entry];
    if (entry && typeof entry === 'object' && 'date' in entry && typeof (entry as { date: unknown }).date === 'string'
      && (!('available' in entry) || (entry as { available: unknown }).available !== false)) {
      return [(entry as { date: string }).date];
    }
    return [];
  });
  return [...new Set(dates.filter((d) => isCalendarDate(d) && d >= today))].sort();
}

export function menuLabels(menu: unknown): string[] {
  const entries: unknown[] = Array.isArray(menu) ? menu
    : menu && typeof menu === 'object' ? Object.values(menu).flatMap((entry: unknown) => (Array.isArray(entry) ? entry : [entry]))
      : [];
  const labels = entries.map((entry) => {
    if (typeof entry === 'string') return entry.trim();
    if (entry && typeof entry === 'object' && 'name' in entry && typeof (entry as { name: unknown }).name === 'string') {
      return (entry as { name: string }).name.trim();
    }
    return '';
  });
  return [...new Set(labels.filter(Boolean))];
}

export function locationText(location: unknown): string {
  if (typeof location === 'string') return location;
  if (location && typeof location === 'object') {
    return Object.values(location).filter((v): v is string => typeof v === 'string' && !!v.trim()).join(', ');
  }
  return '';
}

// ---- Money ----

const roundJod = (value: number) => Math.round(value * FILS) / FILS;
export const jod = (value: number) => `${roundJod(value).toLocaleString('en-US', { maximumFractionDigits: 3 })} JOD`;

/** Same as deliveryFeeFils in delivery-pricing.ts, in JOD. */
export function deliveryFee(subtotal: number): number {
  return Math.round(Math.round(subtotal * FILS) * DELIVERY_SHARE_RATE) / FILS;
}

export interface RentalPrices {
  dailyRentalPrice?: unknown;
  weeklyRentalPrice?: unknown;
}

/** Same as quoteRental in services/rental-rules.ts. Null when the product can't be rented. */
export function rentalQuote(prices: RentalPrices, startDate: string, endDate: string, quantity: number) {
  const daily = typeof prices.dailyRentalPrice === 'number' ? prices.dailyRentalPrice : 0;
  const days = rentalDays(startDate, endDate);
  if (daily <= 0 || days < 1 || !Number.isInteger(quantity) || quantity < 1) return null;
  const weekly = prices.weeklyRentalPrice;
  const hasWeekly = typeof weekly === 'number' && weekly > 0;
  const weeks = hasWeekly ? Math.floor(days / 7) : 0;
  const extraDays = days - weeks * 7;
  const rentalCost = roundJod((weeks * (hasWeekly ? (weekly as number) : 0) + extraDays * daily) * quantity);
  const deposit = roundJod(rentalCost * RENTAL_DEPOSIT_RATE);
  const fee = deliveryFee(rentalCost);
  const totalPrice = roundJod(rentalCost + fee);
  return { days, weeks, extraDays, rentalCost, deliveryFee: fee, deposit, totalPrice, totalDue: roundJod(totalPrice + deposit) };
}

/** A purchase: the sale price times quantity, plus checkout's 15% delivery fee. */
export function purchaseQuote(salePrice: number, quantity: number) {
  const subtotal = roundJod(salePrice * quantity);
  const fee = deliveryFee(subtotal);
  return { subtotal, deliveryFee: fee, total: roundJod(subtotal + fee) };
}

// ---- Bookings (BookingRequest.checkRequest and price) ----

export interface BookableListing {
  id: string;
  companyId: string;
  name?: string;
  price?: number;
  pricePerPerson?: number;
  capacity?: number;
  minimumOrder?: number;
  availableDates?: unknown;
  menu?: unknown;
}

export interface Missing {
  field: keyof PlanFields;
  question: string;
}

export interface CheckResult {
  missing: Missing[];
  /** Problems the customer must change (a wrong date, too many guests...). */
  problems: { field: keyof PlanFields; message: string }[];
}

/** What a booking still needs and what is wrong with it, using the booking form's rules. */
export function checkBooking(kind: BookingKind, item: BookableListing, f: PlanFields, today: string): CheckResult {
  const missing: Missing[] = [];
  const problems: CheckResult['problems'] = [];
  const dates = upcomingDates(item.availableDates, today);
  if (!f.date) {
    missing.push({ field: 'date', question: dates.length ? `Which date? Open dates: ${dates.slice(0, 6).map(dayLabel).join('; ')}.` : 'Which date? (It has no open dates right now.)' });
  } else if (!isCalendarDate(f.date) || f.date < today) {
    problems.push({ field: 'date', message: `${dayLabel(f.date)} has passed.` });
  } else if (!availableOn(item.availableDates, f.date)) {
    problems.push({
      field: 'date',
      message: `${item.name ?? 'This listing'} is not available on ${dayLabel(f.date)}.${dates.length ? ` The closest open dates: ${closest(dates, f.date, 4).map(dayLabel).join('; ')}.` : ' It has no open dates right now.'}`,
    });
  }
  if (!f.time) missing.push({ field: 'time', question: 'What time should it start (for example 18:00)?' });
  else if (!isClockTime(f.time)) problems.push({ field: 'time', message: 'Give the time as HH:MM, for example 18:00.' });

  const minimum = kind === 'catering' ? item.minimumOrder ?? 0 : 0;
  if (f.guests === undefined) {
    missing.push({ field: 'guests', question: minimum ? `How many guests? (The minimum order is ${minimum}.)` : 'How many guests?' });
  } else if (!Number.isInteger(f.guests) || f.guests < 1) {
    problems.push({ field: 'guests', message: 'The number of guests must be a whole number of at least 1.' });
  } else if (kind === 'venue' && (!item.capacity || f.guests > item.capacity)) {
    problems.push({ field: 'guests', message: `${item.name ?? 'This venue'} holds up to ${item.capacity ?? 0} guests.` });
  } else if (kind === 'catering' && (!minimum || f.guests < minimum)) {
    problems.push({ field: 'guests', message: `The catering minimum order is ${minimum} guests.` });
  }

  if (kind === 'venue') {
    if (!f.eventType) missing.push({ field: 'eventType', question: `What kind of event is it? (${VENUE_EVENT_TYPES.join(', ')})` });
    else if (!VENUE_EVENT_TYPES.includes(f.eventType)) problems.push({ field: 'eventType', message: `Choose one of: ${VENUE_EVENT_TYPES.join(', ')}.` });
  }
  if (kind === 'service' && !f.eventType?.trim()) missing.push({ field: 'eventType', question: 'What kind of event is it (for example a wedding)?' });
  if (kind === 'catering') {
    if (!f.serviceType) missing.push({ field: 'serviceType', question: `Which catering service? (${CATERING_SERVICE_TYPES.join(', ')})` });
    else if (!CATERING_SERVICE_TYPES.includes(f.serviceType)) problems.push({ field: 'serviceType', message: `Choose one of: ${CATERING_SERVICE_TYPES.join(', ')}.` });
    const labels = menuLabels(item.menu);
    if (labels.length) {
      if (!f.menuItems?.length) missing.push({ field: 'menuItems', question: `Which menu items? (${labels.join(', ')})` });
      else if (f.menuItems.some((m) => !labels.includes(m))) problems.push({ field: 'menuItems', message: `Pick menu items from: ${labels.join(', ')}.` });
    }
  }
  if (kind !== 'venue' && !f.location?.trim()) missing.push({ field: 'location', question: 'Where is the event (the address or area)?' });
  if ((f.location ?? '').length > 180) problems.push({ field: 'location', message: 'The location is too long (180 characters at most).' });
  if ((f.notes ?? '').length > 500) problems.push({ field: 'notes', message: 'The notes are too long (500 characters at most).' });
  return { missing, problems };
}

/** The `count` dates nearest to `target`, in calendar order. */
export function closest(dates: string[], target: string, count: number): string[] {
  const t = Date.parse(`${target}T00:00:00Z`);
  return [...dates].sort((a, b) => Math.abs(Date.parse(`${a}T00:00:00Z`) - t) - Math.abs(Date.parse(`${b}T00:00:00Z`) - t))
    .slice(0, count).sort();
}

/** BookingRequest.price: catering is per person × guests (2 decimals); a package uses its own price. */
export function bookingPrice(kind: BookingKind, item: BookableListing, guests: number, packagePrice?: number | null): number {
  if (kind === 'catering') return Math.round((item.pricePerPerson ?? Number.NaN) * guests * 100) / 100;
  return packagePrice !== undefined && packagePrice !== null ? packagePrice : item.price ?? Number.NaN;
}

// ---- Events (Create Event form) ----

export function checkEvent(f: PlanFields, today: string): CheckResult {
  const missing: Missing[] = [];
  const problems: CheckResult['problems'] = [];
  if (!f.name?.trim()) missing.push({ field: 'name', question: 'What should the event be called?' });
  else if (f.name.length > 100) problems.push({ field: 'name', message: 'The name is too long (100 characters at most).' });
  if (!f.eventType?.trim()) missing.push({ field: 'eventType', question: 'What type of event is it (wedding, conference, birthday...)?' });
  if (!f.date) missing.push({ field: 'date', question: 'What date is the event?' });
  else if (!isCalendarDate(f.date) || f.date < today) problems.push({ field: 'date', message: `${dayLabel(f.date)} has passed. Choose a future date.` });
  if (!f.location?.trim()) missing.push({ field: 'location', question: 'Where will it take place?' });
  else if (f.location.length > 180) problems.push({ field: 'location', message: 'The location is too long (180 characters at most).' });
  if (f.guests === undefined) missing.push({ field: 'guests', question: 'How many guests are you expecting?' });
  else if (!Number.isInteger(f.guests) || f.guests < 1) problems.push({ field: 'guests', message: 'The number of guests must be a whole number of at least 1.' });
  if (f.budget === undefined) missing.push({ field: 'budget', question: 'What is your budget in JOD? (Say 0 if you have none yet.)' });
  else if (!Number.isFinite(f.budget) || f.budget < 0) problems.push({ field: 'budget', message: 'The budget must be 0 JOD or more.' });
  if ((f.description ?? '').length > 1000) problems.push({ field: 'description', message: 'The description is too long (1000 characters at most).' });
  return { missing, problems };
}

// ---- Rentals and purchases: the quantity and dates only (stock is checked against live data) ----

export function checkRental(f: PlanFields, today: string): CheckResult {
  const missing: Missing[] = [];
  const problems: CheckResult['problems'] = [];
  if (f.quantity === undefined) missing.push({ field: 'quantity', question: 'How many do you need?' });
  else if (!Number.isInteger(f.quantity) || f.quantity < 1) problems.push({ field: 'quantity', message: 'The quantity must be a whole number of at least 1.' });
  if (!f.startDate) missing.push({ field: 'startDate', question: 'From which date do you need it?' });
  else if (!isCalendarDate(f.startDate) || f.startDate < today) problems.push({ field: 'startDate', message: `${dayLabel(f.startDate)} has passed. Rentals start today or later.` });
  if (!f.endDate) missing.push({ field: 'endDate', question: 'Until which date (the last day you need it)?' });
  else if (!isCalendarDate(f.endDate) || (f.startDate && isCalendarDate(f.startDate) && f.endDate < f.startDate)) {
    problems.push({ field: 'endDate', message: 'The end date must be on or after the start date.' });
  }
  return { missing, problems };
}

export function checkPurchase(f: PlanFields): CheckResult {
  if (f.quantity === undefined) return { missing: [{ field: 'quantity', question: 'How many do you want to buy?' }], problems: [] };
  if (!Number.isInteger(f.quantity) || f.quantity < 1) {
    return { missing: [], problems: [{ field: 'quantity', message: 'The quantity must be a whole number of at least 1.' }] };
  }
  return { missing: [], problems: [] };
}

/** Product availability window (services/product-availability.ts): switched on and inside its dates. */
export function productOpen(availability: unknown, start: string, end = start): string {
  const a = availability && typeof availability === 'object' && !Array.isArray(availability) ? (availability as Record<string, unknown>) : {};
  if (a['available'] === false || a['isAvailable'] === false) return 'This product is switched off by its company right now.';
  const from = isCalendarDate(a['availableFrom']) ? (a['availableFrom'] as string) : null;
  const until = isCalendarDate(a['availableUntil']) ? (a['availableUntil'] as string) : null;
  if (from && start < from) return `This product is available from ${dayLabel(from)}.`;
  if (until && end > until) return `This product is available until ${dayLabel(until)}.`;
  return '';
}

/** Keeps only known fields with the right types (the plan comes back from the browser on every turn). */
export function cleanPlan(raw: unknown): AgentPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { action?: unknown; fields?: unknown };
  if (!AGENT_ACTIONS.includes(r.action as AgentAction)) return null;
  const src = (r.fields && typeof r.fields === 'object' ? r.fields : {}) as Record<string, unknown>;
  const fields: PlanFields = {};
  const str = (k: keyof PlanFields, max = 500) => {
    const v = src[k];
    if (typeof v === 'string' && v.trim()) (fields as Record<string, unknown>)[k] = v.trim().slice(0, max);
    else if (typeof v === 'number' && Number.isFinite(v) && ['itemId', 'packageId', 'productId', 'eventId', 'bookingId'].includes(k)) {
      (fields as Record<string, unknown>)[k] = String(v);
    }
  };
  const num = (k: keyof PlanFields) => {
    const v = typeof src[k] === 'string' && (src[k] as string).trim() !== '' ? Number(src[k]) : src[k];
    if (typeof v === 'number' && Number.isFinite(v)) (fields as Record<string, unknown>)[k] = v;
  };
  for (const k of ['itemId', 'packageId', 'date', 'time', 'eventType', 'serviceType', 'location', 'eventId', 'productId',
    'startDate', 'endDate', 'name', 'bookingId'] as const) str(k, 200);
  str('notes', 600);
  str('description', 1100);
  for (const k of ['guests', 'quantity', 'budget'] as const) num(k);
  if (['service', 'venue', 'catering'].includes(src['kind'] as string)) fields.kind = src['kind'] as BookingKind;
  if (Array.isArray(src['menuItems'])) {
    fields.menuItems = src['menuItems'].filter((m): m is string => typeof m === 'string' && !!m.trim()).map((m) => m.trim()).slice(0, 20);
  }
  return { action: r.action as AgentAction, fields };
}

// ---- Conversation memory: which items the customer has been shown ----
// The chat sends each turn as text. An assistant turn carries the cards it showed ("[Shown: Gold
// Chair (product id 32)]") and how its proposal ended, so a later "2" or "yes" can still refer to
// the item, and the server can tell a real earlier item from one the model made up.

export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
  cards?: { kind: string; id: string; title: string }[];
  proposal?: { title: string };
  state?: 'open' | 'running' | 'done' | 'dismissed' | 'replaced';
  outcome?: { message?: string };
}

/** The text the chat sends for one turn. */
export function historyText(turn: HistoryTurn): string {
  let text = turn.content;
  if (turn.cards?.length && !turn.proposal) {
    text += `\n[Shown: ${turn.cards.map((c) => `${c.title} (${c.kind === 'booking' ? `booking #${c.id}` : `${c.kind} id ${c.id}`})`).join('; ')}]`;
  }
  if (turn.proposal) {
    const end = turn.state === 'done' ? `done. ${turn.outcome?.message ?? ''}`.trim() : turn.state === 'dismissed' ? 'the customer said no' : 'not confirmed';
    text += `\n[Proposal "${turn.proposal.title}": ${end}]`;
  }
  return text;
}

const CLOSED_PROPOSAL = /\[Proposal ".*": (done\.|the customer said no)/;

/**
 * Ids mentioned in the conversation since the last finished proposal: cards the agent showed and
 * items the customer chose ("I choose X (product id 31)"). Keys are "product:31", "venue:4",
 * "booking:7". A finished task closes its items, so "rent 20 chairs" after buying dispensers can't
 * reuse the dispensers.
 */
export function shownIds(turns: { role: string; content: string }[]): Set<string> {
  const ids = new Set<string>();
  for (let i = turns.length - 1; i >= 0; i--) {
    const text = turns[i].content;
    if (turns[i].role === 'assistant' && CLOSED_PROPOSAL.test(text)) break;
    for (const m of text.matchAll(/\((product|service|venue|catering) id ([\w-]+)\)/g)) ids.add(`${m[1]}:${m[2]}`);
    for (const m of text.matchAll(/booking #([\w-]+)/g)) ids.add(`booking:${m[1]}`);
  }
  return ids;
}

/**
 * Drops an item id the model set unless it is known: returned by a tool this turn, shown or chosen
 * earlier (shownIds), or already in the plan for the same action.
 */
export function keepKnownIds(next: AgentPlan, previous: AgentPlan | null, known: Set<string>): void {
  const f = next.fields;
  const kept = (key: 'productId' | 'itemId' | 'bookingId') => previous?.action === next.action && previous.fields[key] === f[key];
  if (f.productId && !kept('productId') && !known.has(`product:${f.productId}`)) delete f.productId;
  if (f.itemId && !kept('itemId') && !(f.kind ? known.has(`${f.kind}:${f.itemId}`) : ['service', 'venue', 'catering'].some((k) => known.has(`${k}:${f.itemId}`)))) delete f.itemId;
  if (f.bookingId && !kept('bookingId') && !known.has(`booking:${f.bookingId}`)) delete f.bookingId;
}

const RELATIVE_DAY = /\b(today|tomorrow|tonight|weekend|next|this|sunday|monday|tuesday|wednesday|thursday|friday|saturday|week|month)\b/i;
const PART_OF_DAY = /\b(noon|midnight|morning|afternoon|evening|night)\b/i;
const NUMBER_WORD = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|hundred|thousand|couple|few)\b/i;

/**
 * Drops a date, time, quantity or guest count the model added or changed without the customer
 * typing anything like it ("30" must not become a start date of today). Values the plan already
 * held for the same action stay. A loose check on purpose: it only needs the number to appear.
 */
export function dropUntypedValues(next: AgentPlan, previous: AgentPlan | null, userTexts: string[]): void {
  // Leave out "(product id 31)" from Choose messages: those numbers are ids, not answers.
  const text = userTexts.join('\n').replace(/\((?:product|service|venue|catering) id [\w-]+\)|booking #[\w-]+/gi, '');
  const numbers = new Set((text.match(/\d+/g) ?? []).map(Number));
  const f = next.fields;
  const same = (key: keyof PlanFields) => previous?.action === next.action && previous.fields[key] === f[key];
  for (const key of ['date', 'startDate', 'endDate'] as const) {
    const value = f[key];
    if (value && !same(key) && !numbers.has(Number(value.slice(8, 10))) && !RELATIVE_DAY.test(text)) delete f[key];
  }
  if (f.time && !same('time')) {
    const hour = Number(f.time.slice(0, 2));
    if (!numbers.has(hour) && !numbers.has(hour % 12 || 12) && !PART_OF_DAY.test(text)) delete f.time;
  }
  for (const key of ['quantity', 'guests'] as const) {
    const value = f[key];
    if (value !== undefined && !same(key) && value !== 1 && !numbers.has(value) && !NUMBER_WORD.test(text)) delete f[key];
  }
}
