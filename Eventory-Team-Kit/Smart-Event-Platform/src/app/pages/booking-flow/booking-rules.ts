import type { Booking } from '../../models/booking';
import { isCalendarDate } from '../../services/booking-events-client';

export function todayInJordan(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Amman', dateStyle: 'short' }).format(new Date());
}

export function availableOn(availability: unknown, date: string): boolean {
  if (!Array.isArray(availability)) {
    return false;
  }
  return availability.some((entry: unknown) => {
    if (entry === date) {
      return true;
    }
    if (!entry || typeof entry !== 'object' || !('date' in entry)) {
      return false;
    }
    return entry.date === date && (!('available' in entry) || entry.available !== false);
  });
}

/** The listing's bookable dates from today on (Asia/Amman), sorted and without duplicates. */
export function upcomingDates(availability: unknown): string[] {
  if (!Array.isArray(availability)) {
    return [];
  }
  const dates = availability.flatMap((entry: unknown) => {
    if (typeof entry === 'string') {
      return [entry];
    }
    if (entry && typeof entry === 'object' && 'date' in entry && typeof entry.date === 'string' &&
      (!('available' in entry) || entry.available !== false)) {
      return [entry.date];
    }
    return [];
  });
  return [...new Set(dates.filter(isBookableDate))].sort();
}

export function sameBookingSlot(
  first: Pick<Booking, 'providerId' | 'bookingType' | 'itemId' | 'date' | 'time'>,
  second: Pick<Booking, 'providerId' | 'bookingType' | 'itemId' | 'date' | 'time'>,
): boolean {
  return first.providerId === second.providerId && first.bookingType === second.bookingType &&
    first.itemId === second.itemId && first.date === second.date &&
    (first.bookingType === 'venue' || first.time === second.time);
}

export function menuLabels(menu: unknown): string[] {
  const entries: unknown[] = Array.isArray(menu) ? menu :
    menu && typeof menu === 'object' ? Object.values(menu).flatMap((entry: unknown) =>
      Array.isArray(entry) ? entry : [entry],
    ) : [];
  const labels = entries.map((entry) => {
    if (typeof entry === 'string') {
      return entry.trim();
    }
    if (entry && typeof entry === 'object' && 'name' in entry && typeof entry.name === 'string') {
      return entry.name.trim();
    }
    return '';
  });
  return [...new Set(labels.filter(Boolean))];
}

export function locationLabel(location: unknown): string {
  if (typeof location === 'string') {
    return location;
  }
  if (location && typeof location === 'object') {
    return Object.values(location).filter((value): value is string => typeof value === 'string' && !!value.trim()).join(', ');
  }
  return '';
}

export function isBookableDate(date: string): boolean {
  return isCalendarDate(date) && date >= todayInJordan();
}
