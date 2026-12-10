import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Booking } from '../models/booking';
import { ammanToday, BookingsApi, canCompleteBooking, holdsSlot } from './bookings-api';

// Audit 2026-12-10: a booking marked completed early let a second customer request the same slot.
const base: Booking = {
  id: '1', customerId: 'c1', providerId: 'p1', itemId: 'v1', bookingType: 'venue', date: '2027-03-10', time: '18:00',
  guests: 50, packageId: '', price: 100, status: 'completed', eventId: '',
} as Booking;

function stubRecords(records: Booking[]) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(records.map((r) => ({ ...r, recordType: 'booking' }))), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('booking slots', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('treats approved and completed bookings as holding their slot', () => {
    expect(holdsSlot({ status: 'approved' })).toBe(true);
    expect(holdsSlot({ status: 'completed' })).toBe(true);
    expect(holdsSlot({ status: 'pending' })).toBe(false);
    expect(holdsSlot({ status: 'cancelled' })).toBe(false);
  });

  it('refuses a new request for a slot that has a completed booking', async () => {
    const fetchMock = stubRecords([base]);
    const api = new BookingsApi();
    await expect(api.create({ ...base, id: undefined, customerId: 'c2', status: 'pending' } as never))
      .rejects.toThrow('This venue is already booked on that day.');
    expect(fetchMock.mock.calls.every(([, init]) => !init || (init as RequestInit).method !== 'POST')).toBe(true);
  });

  it('lets a booking be completed only on or after its date', () => {
    expect(canCompleteBooking({ status: 'approved', date: '2027-03-10' }, '2027-03-09')).toBe(false);
    expect(canCompleteBooking({ status: 'approved', date: '2027-03-10' }, '2027-03-10')).toBe(true);
    expect(canCompleteBooking({ status: 'pending', date: '2027-03-10' }, '2027-03-11')).toBe(false);
  });

  it('works out today in Amman', () => {
    // 23:30 UTC on 9 March is already 10 March in Amman (UTC+3).
    expect(ammanToday(new Date('2027-03-09T23:30:00Z'))).toBe('2027-03-10');
  });
});
