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
    this.checkStatus(status);

    if (!isCalendarDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new Error('Enter a valid booking date and time.');
    }
    if (!Number.isInteger(guests) || guests < 1 || !Number.isFinite(price) || price < 0) {
      throw new Error('Enter a positive guest count and a non-negative price.');
    }

    return this.client.write('POST', {
      customerId, providerId, itemId, bookingType, date, time, guests,
      packageId: packageId ?? '', price, status, eventId: eventId ?? '', details,
    });
  }

  async updateStatus(id: string, status: BookingStatus): Promise<Booking> {
    this.checkStatus(status);
    return this.client.write('PUT', { status }, id);
  }

  private checkStatus(status: BookingStatus): void {
    if (!BOOKING_STATUSES.includes(status)) {
      throw new Error('Choose a supported booking status.');
    }
  }
}
