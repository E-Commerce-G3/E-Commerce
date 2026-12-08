import { Injectable } from '@angular/core';
import type { EventChanges, EventRecord, NewEvent } from '../models/event';
import { BookingEventsClient, isCalendarDate } from './booking-events-client';

@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly client = new BookingEventsClient<EventRecord>('event');

  list(customerId?: string): Promise<EventRecord[]> {
    return this.client.list({ customerId });
  }

  find(id: string): Promise<EventRecord | null> {
    return this.client.find(id);
  }

  async findForCustomer(id: string, customerId: string): Promise<EventRecord | null> {
    const event = await this.find(id);
    return event?.customerId === customerId ? event : null;
  }

  async create(event: NewEvent): Promise<EventRecord> {
    if (!event.customerId.trim()) {
      throw new Error('An event requires a customer ID.');
    }

    return this.client.write('POST', {
      customerId: event.customerId,
      ...this.details(event),
      image: event.image ?? '',
    });
  }

  async update(id: string, changes: EventChanges): Promise<EventRecord> {
    return this.client.write('PUT', this.details(changes), id);
  }

  remove(id: string): Promise<void> {
    return this.client.remove(id);
  }

  private details(changes: EventChanges): EventChanges {
    const { name, type, date, location, attendees, budget, description, image, requirements } = changes;

    if (name !== undefined && !name.trim()) {
      throw new Error('An event name is required.');
    }
    if (date !== undefined && !isCalendarDate(date)) {
      throw new Error('Enter a valid event date.');
    }
    if (attendees !== undefined && (!Number.isInteger(attendees) || attendees < 1)) {
      throw new Error('Enter a positive whole number of attendees.');
    }
    if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
      throw new Error('Enter a non-negative event budget.');
    }
    if (requirements !== undefined && !Array.isArray(requirements)) {
      throw new Error('Event requirements must be a list.');
    }

    return { name, type, date, location, attendees, budget, description, image, requirements };
  }
}
