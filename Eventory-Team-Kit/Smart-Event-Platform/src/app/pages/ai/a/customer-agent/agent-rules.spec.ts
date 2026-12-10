import { describe, expect, it } from 'vitest';
import * as bookingRules from '../../../booking-flow/booking-rules';
import { CATERING_SERVICE_TYPES as FORM_CATERING_TYPES, VENUE_EVENT_TYPES as FORM_VENUE_TYPES } from '../../../booking-flow/booking-request';
import { deliveryFeeFils } from '../../../../services/delivery-pricing';
import { quoteRental } from '../../../../services/rental-rules';
import {
  CATERING_SERVICE_TYPES, VENUE_EVENT_TYPES, availableOn, bookingPrice, checkBooking, checkEvent, checkRental, cleanPlan,
  deliveryFee, dropUntypedValues, historyText, keepKnownIds, menuLabels, productOpen, purchaseQuote, rentalQuote, shownIds, upcomingDates,
  type AgentPlan, type HistoryTurn,
} from './agent-rules';

// The agent's rules are copies (the Node AI server can't import Angular files). These tests fail
// when an owner changes the original and the copy drifts.
describe('agent rules match the owners\' rules', () => {
  it('uses the booking form\'s event and catering types', () => {
    expect(VENUE_EVENT_TYPES).toEqual(FORM_VENUE_TYPES);
    expect(CATERING_SERVICE_TYPES).toEqual(FORM_CATERING_TYPES);
  });

  it('reads listing dates and menus like booking-rules', () => {
    const availability = ['2030-01-02', { date: '2030-01-05' }, { date: '2030-01-07', available: false }, '2020-01-01', 'junk'];
    for (const day of ['2030-01-02', '2030-01-05', '2030-01-07', '2020-01-01', '2030-02-01']) {
      expect(availableOn(availability, day)).toBe(bookingRules.availableOn(availability, day));
    }
    expect(upcomingDates(availability, bookingRules.todayInJordan())).toEqual(bookingRules.upcomingDates(availability));
    const menu = { mains: ['Mixed grill', { name: 'Mansaf' }], dessert: 'Kunafa' };
    expect(menuLabels(menu)).toEqual(bookingRules.menuLabels(menu));
  });

  it('prices rentals exactly like quoteRental (weeks, extra days, 15% delivery, 20% deposit)', () => {
    const cases = [
      { daily: 4, weekly: 18, start: '2030-03-01', end: '2030-03-03', qty: 100 },
      { daily: 120, weekly: 600, start: '2030-03-01', end: '2030-03-10', qty: 2 },
      { daily: 1.5, weekly: 0, start: '2030-03-01', end: '2030-03-08', qty: 7 },
      { daily: 3.333, weekly: 14.1, start: '2030-03-01', end: '2030-03-15', qty: 13 },
    ];
    for (const c of cases) {
      const prices = { dailyRentalPrice: c.daily, weeklyRentalPrice: c.weekly };
      const ours = rentalQuote(prices, c.start, c.end, c.qty)!;
      const theirs = quoteRental(prices, { startDate: c.start, endDate: c.end, quantity: c.qty });
      expect(ours).toEqual(theirs);
    }
    expect(rentalQuote({ dailyRentalPrice: 0 }, '2030-03-01', '2030-03-02', 1)).toBeNull();
  });

  it('adds checkout\'s delivery fee to purchases', () => {
    for (const subtotal of [32, 55.5, 0.333, 1234.567]) {
      expect(deliveryFee(subtotal)).toBe(deliveryFeeFils(Math.round(subtotal * 1000)) / 1000);
    }
    expect(purchaseQuote(28, 2)).toEqual({ subtotal: 56, deliveryFee: 8.4, total: 64.4 });
  });
});

describe('booking checks (BookingRequest.checkRequest)', () => {
  const today = '2030-01-01';
  const venue = { id: '1', companyId: '9', name: 'Garden Hall', price: 420, capacity: 120, availableDates: ['2030-01-15'] };
  const catering = { id: '2', companyId: '9', name: 'Buffet', pricePerPerson: 14, minimumOrder: 25, availableDates: ['2030-01-15'], menu: ['Mixed grill', 'Dessert'] };

  it('asks for everything a venue booking needs', () => {
    const { missing } = checkBooking('venue', venue, {}, today);
    expect(missing.map((m) => m.field)).toEqual(['date', 'time', 'guests', 'eventType']);
    expect(missing[0].question).toContain('15 Jan 2030');
  });

  it('rejects an unlisted date, over-capacity guests and an unknown event type', () => {
    const { problems } = checkBooking('venue', venue, { date: '2030-01-20', time: '18:00', guests: 300, eventType: 'Party' }, today);
    expect(problems.map((p) => p.field)).toEqual(['date', 'guests', 'eventType']);
    expect(problems[0].message).toContain('not available on');
  });

  it('needs a location, service type and menu for catering, and enforces the minimum order', () => {
    const { missing, problems } = checkBooking('catering', catering, { date: '2030-01-15', time: '13:00', guests: 10 }, today);
    expect(missing.map((m) => m.field)).toEqual(['serviceType', 'menuItems', 'location']);
    expect(problems).toEqual([{ field: 'guests', message: 'The catering minimum order is 25 guests.' }]);
  });

  it('accepts a complete service booking and prices it like the form', () => {
    const service = { id: '3', companyId: '15', name: 'Photography', price: 650, availableDates: ['2030-01-19'] };
    const result = checkBooking('service', service, { date: '2030-01-19', time: '17:00', guests: 150, eventType: 'Wedding', location: 'Amman' }, today);
    expect(result).toEqual({ missing: [], problems: [] });
    expect(bookingPrice('service', service, 150)).toBe(650);
    expect(bookingPrice('service', service, 150, 360)).toBe(360);
    expect(bookingPrice('catering', catering, 33)).toBe(462);
  });
});

describe('other checks', () => {
  it('needs dates and a quantity for rentals', () => {
    expect(checkRental({}, '2030-01-01').missing.map((m) => m.field)).toEqual(['quantity', 'startDate', 'endDate']);
    expect(checkRental({ quantity: 2, startDate: '2029-12-30', endDate: '2030-01-02' }, '2030-01-01').problems[0].field).toBe('startDate');
  });

  it('needs the Create Event form\'s fields', () => {
    expect(checkEvent({}, '2030-01-01').missing.map((m) => m.field)).toEqual(['name', 'eventType', 'date', 'location', 'guests', 'budget']);
    expect(checkEvent({ name: 'Ali & Sara', eventType: 'Wedding', date: '2030-02-01', location: 'Amman', guests: 150, budget: 0 }, '2030-01-01'))
      .toEqual({ missing: [], problems: [] });
  });

  it('honours the product availability window', () => {
    expect(productOpen({ available: true, availableFrom: '2030-01-10', availableUntil: null }, '2030-01-05')).toContain('available from');
    expect(productOpen({ isAvailable: false }, '2030-01-05')).toContain('switched off');
    expect(productOpen({ available: true }, '2030-01-05')).toBe('');
  });

  it('cleans a plan sent back by the browser', () => {
    expect(cleanPlan({ action: 'delete_everything', fields: {} })).toBeNull();
    expect(cleanPlan({ action: 'rent', fields: { productId: 37, quantity: '100', startDate: '2030-02-12', evil: 'x' } }))
      .toEqual({ action: 'rent', fields: { productId: '37', quantity: 100, startDate: '2030-02-12' } });
  });
});

// Multi-turn: the item is found in one turn and the missing details come in later turns, when the
// model sets the plan without searching again. The id must survive; an invented one must not.
describe('conversation memory', () => {
  const dispenser = { kind: 'product', id: '60', title: 'Glass Beverage Dispenser, 8 L' };
  const centerpiece = { kind: 'product', id: '51', title: 'Candle and Flower Centerpiece' };
  const send = (turns: HistoryTurn[]) => turns.map((t) => ({ role: t.role, content: historyText(t) }));
  const keep = (turns: HistoryTurn[], next: AgentPlan, previous: AgentPlan | null = null, thisTurn: string[] = []) => {
    keepKnownIds(next, previous, new Set([...shownIds(send(turns)), ...thisTurn]));
    return next.fields;
  };

  it('buy: item shown, then "2", then "yes" keeps the item', () => {
    const turns: HistoryTurn[] = [
      { role: 'user', content: 'I want to buy glass beverage dispensers' },
      { role: 'assistant', content: 'I found these. Do you want the 8 L one?', cards: [dispenser, centerpiece] },
      { role: 'user', content: '2' },
    ];
    expect(keep(turns, { action: 'buy', fields: { productId: '60', quantity: 2 } })).toEqual({ productId: '60', quantity: 2 });
    turns.push({ role: 'assistant', content: 'Here is what I will do.' }, { role: 'user', content: 'yes' });
    expect(keep(turns, { action: 'buy', fields: { productId: '60', quantity: 2 } })).toEqual({ productId: '60', quantity: 2 });
  });

  it('rent: product, then dates, then quantity', () => {
    const turns: HistoryTurn[] = [
      { role: 'user', content: 'rent gold chairs' },
      { role: 'assistant', content: 'From which date?', cards: [{ kind: 'product', id: '32', title: 'Gold Chiavari Chair' }] },
      { role: 'user', content: '12 to 14 Feb' },
      { role: 'assistant', content: 'How many do you need?' },
      { role: 'user', content: '20' },
    ];
    const plan: AgentPlan = { action: 'rent', fields: { productId: '32', startDate: '2027-02-12', endDate: '2027-02-14' } };
    // Turn 2: the model repeats the id from the cards shown a turn earlier.
    expect(keep(turns.slice(0, 3), { action: 'rent', fields: { productId: '32', startDate: '2027-02-12', endDate: '2027-02-14' } })).toHaveProperty('productId', '32');
    // Turn 3: the plan already holds it.
    expect(keep(turns, { action: 'rent', fields: { productId: '32', quantity: 20 } }, plan)).toHaveProperty('productId', '32');
  });

  it('book: listing, then date and time, then guests', () => {
    const turns: HistoryTurn[] = [
      { role: 'user', content: 'I need a wedding photographer' },
      { role: 'assistant', content: 'Which date?', cards: [{ kind: 'service', id: '2', title: 'Photography' }] },
      { role: 'user', content: '19 Jan at 5pm' },
    ];
    expect(keep(turns, { action: 'book', fields: { kind: 'service', itemId: '2', date: '2027-01-19', time: '17:00' } })).toHaveProperty('itemId', '2');
    // Same id, wrong kind: not what was shown.
    expect(keep(turns, { action: 'book', fields: { kind: 'venue', itemId: '2' } })).not.toHaveProperty('itemId');
  });

  it('Choose, then answering a question', () => {
    const turns: HistoryTurn[] = [
      { role: 'user', content: 'I choose Gold Chiavari Chair (product id 32).' },
      { role: 'assistant', content: 'How many do you need?' },
      { role: 'user', content: '50, from 3 to 4 March' },
    ];
    expect(keep(turns, { action: 'rent', fields: { productId: '32', quantity: 50 } })).toHaveProperty('productId', '32');
  });

  it('drops ids nobody was shown, and items of a finished task', () => {
    const turns: HistoryTurn[] = [
      { role: 'user', content: 'add 3 dispensers to my cart' },
      { role: 'assistant', content: 'Here is what I will do.', cards: [dispenser], proposal: { title: 'Add 3 × Glass Beverage Dispenser, 8 L to your cart' }, state: 'done', outcome: { message: 'Added 3 to your cart.' } },
      { role: 'user', content: 'now rent 20 chairs' },
    ];
    expect(keep(turns, { action: 'rent', fields: { productId: '60', quantity: 20 } })).toEqual({ quantity: 20 });
    expect(keep(turns, { action: 'rent', fields: { productId: '32' } }, null, ['product:32'])).toHaveProperty('productId', '32');
    expect(keep([{ role: 'user', content: 'buy speakers' }], { action: 'buy', fields: { productId: '99' } })).toEqual({});
    // A proposal the customer didn't confirm leaves its item open.
    turns[1] = { ...turns[1], state: 'replaced' };
    expect(shownIds(send(turns)).has('product:60')).toBe(false); // proposal turns don't list cards
    expect(keep(turns, { action: 'buy', fields: { productId: '60' } }, { action: 'buy', fields: { productId: '60', quantity: 3 } })).toHaveProperty('productId', '60');
  });

  it('bookings: chosen by number', () => {
    expect(shownIds([{ role: 'user', content: 'cancel booking #7 please' }]).has('booking:7')).toBe(true);
  });
});

describe('dropUntypedValues', () => {
  const run = (texts: string[], fields: AgentPlan['fields'], previous: AgentPlan | null = null) => {
    const next: AgentPlan = { action: 'rent', fields: { ...fields } };
    dropUntypedValues(next, previous, texts);
    return next.fields;
  };

  it('drops a start date the customer never gave (answering "30" to "how many")', () => {
    expect(run(['I need chairs to rent', 'I choose White Folding Garden Chair (product id 31).', '30'], { productId: '31', quantity: 30, startDate: '2026-12-10' }))
      .toEqual({ productId: '31', quantity: 30 });
  });

  it('keeps what was typed, in any common form', () => {
    expect(run(['from 12 to 14 Feb'], { startDate: '2027-02-12', endDate: '2027-02-14' })).toEqual({ startDate: '2027-02-12', endDate: '2027-02-14' });
    expect(run(['19 Jan at 5pm', '150 guests'], { date: '2027-01-19', time: '17:00', guests: 150 })).toEqual({ date: '2027-01-19', time: '17:00', guests: 150 });
    expect(run(['tomorrow evening, two dozen'], { date: '2026-12-11', time: '19:00', quantity: 24 })).toEqual({ date: '2026-12-11', time: '19:00', quantity: 24 });
    expect(run(['add a dispenser'], { quantity: 1 })).toEqual({ quantity: 1 });
  });

  it('keeps values already in the plan, drops invented counts', () => {
    const previous: AgentPlan = { action: 'rent', fields: { startDate: '2027-03-03', quantity: 50 } };
    expect(run(['yes'], { startDate: '2027-03-03', quantity: 50 }, previous)).toEqual({ startDate: '2027-03-03', quantity: 50 });
    expect(run(['buy speakers'], { quantity: 4 })).toEqual({});
  });
});
