import { Injectable } from '@angular/core';
import {
  BOOKING_STATUSES,
  BOOKING_TYPES,
  type Booking,
  type BookingFilters,
  type BookingStatus,
  type NewBooking,
} from '../models/booking';
import { BookingEventsClient, isCalendarDate } from './booking-events-client';

type BookableListing = Pick<Booking, 'providerId' | 'bookingType' | 'itemId'>;

export function bookingListingKey(booking: BookableListing): string {
  return JSON.stringify([booking.providerId, booking.bookingType, booking.itemId]);
}

/**
 * Statuses that hold a slot. A completed booking still owns its date and time: a provider could mark one
 * complete early, and the slot must not reopen for a second customer (audit 2026-12-10).
 */
export const SLOT_HOLDING_STATUSES: readonly string[] = ['approved', 'completed'];

export function holdsSlot(booking: Pick<Booking, 'status'>): boolean {
  return SLOT_HOLDING_STATUSES.includes(booking.status);
}

/** Today's date in Amman as YYYY-MM-DD (the platform's business day). */
export function ammanToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** A booking can be marked complete only on or after its own date. */
export function canCompleteBooking(booking: Pick<Booking, 'status' | 'date'>, today = ammanToday()): boolean {
  return booking.status === 'approved' && booking.date <= today;
}

/** Same reservable slot: venues are booked by calendar day, services and catering by date and time. */
export function sameBookingSlot(
  first: Pick<Booking, 'bookingType' | 'date' | 'time'>,
  second: Pick<Booking, 'bookingType' | 'date' | 'time'>,
): boolean {
  return first.date === second.date && (first.bookingType === 'venue' || first.time === second.time);
}

@Injectable({ providedIn: 'root' })
export class BookingsApi {
  private readonly client = new BookingEventsClient<Booking>('booking');

  list({ customerId, providerId, itemId, eventId }: BookingFilters = {}): Promise<Booking[]> {
    return this.client.list({ customerId, providerId, itemId, eventId });
  }

  find(id: string): Promise<Booking | null> {
    return this.client.find(id);
  }

  async create(booking: NewBooking): Promise<Booking> {
    const { customerId, providerId, itemId, bookingType, date, time, guests, packageId, price, status, eventId, details } = booking;
    if (![customerId, providerId, itemId].every((id) => id.trim())) {
      throw new Error('Booking requires customer, provider, and item IDs.');
    }
    if (!BOOKING_TYPES.includes(bookingType)) {
      throw new Error('Choose a supported booking type.');
    }
    if (status !== 'pending') throw new Error('New booking requests must start pending.');

    if (!isCalendarDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new Error('Enter a valid booking date and time.');
    }
    if (!Number.isInteger(guests) || guests < 1 || !Number.isFinite(price) || price < 0) {
      throw new Error('Enter a positive guest count and a non-negative price.');
    }

    await this.assertAvailable(booking, true);
    return this.client.write('POST', {
      customerId, providerId, itemId, bookingType, date, time, guests,
      packageId: packageId ?? '', price, status, eventId: eventId ?? '', details,
    });
  }

  async updateStatus(id: string, status: BookingStatus): Promise<Booking> {
    this.checkStatus(status);
    const current = await this.find(id);
    if (!current) throw new Error('This booking could not be found.');
    if (current.status === status) return current;
    const allowed = (current.status === 'pending' && ['approved', 'rejected', 'cancelled'].includes(status)) ||
      (current.status === 'approved' && ['completed', 'cancelled'].includes(status));
    if (!allowed) throw new Error('This booking status changed. Refresh and try again.');
    if (status === 'completed' && !canCompleteBooking(current)) {
      throw new Error(`This booking is on ${current.date}. You can mark it complete on or after that day.`);
    }
    if (status === 'approved') await this.assertAvailable(current, false, id);
    return this.client.write('PUT', { status }, id);
  }

  private async assertAvailable(booking: NewBooking, includePending: boolean, excludeId?: string): Promise<void> {
    const records = await this.list({
      providerId: booking.providerId, itemId: booking.packageId ? undefined : booking.itemId,
    });
    const relevant = records.filter((other) => other.id !== excludeId);
    const key = bookingListingKey(booking);
    // Approved and completed bookings hold their own slot only (brief: other dates stay bookable).
    const sameListing = relevant.filter((other) => bookingListingKey(other) === key && sameBookingSlot(booking, other));
    if (sameListing.some(holdsSlot)) {
      throw new Error(booking.bookingType === 'venue'
        ? 'This venue is already booked on that day. Choose another date.'
        : 'That slot is already booked. Choose another date or time.');
    }
    if (booking.packageId && relevant.some((other) => holdsSlot(other) &&
      other.packageId === booking.packageId && sameBookingSlot(booking, other))) {
      throw new Error('This package is already booked for that slot. Choose another date or time.');
    }
    if (includePending && sameListing.some((other) => other.status === 'pending')) {
      throw new Error('That slot already has a request. Choose another date or time.');
    }
  }

  private checkStatus(status: BookingStatus): void {
    if (!BOOKING_STATUSES.includes(status)) {
      throw new Error('Choose a supported booking status.');
    }
  }
}
