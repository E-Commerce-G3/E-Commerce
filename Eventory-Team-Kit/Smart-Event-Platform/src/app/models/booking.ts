// Proposed in AGENTS.md and docs/mockapi-resources.md. Confirm with the team before publishing.
export const BOOKING_TYPES = ['service', 'venue', 'catering'] as const;
export const BOOKING_STATUSES = ['pending', 'approved', 'rejected', 'completed', 'cancelled'] as const;

export type BookingType = (typeof BOOKING_TYPES)[number];
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface BookingDetails {
  eventType?: string;
  location?: string;
  notes?: string;
  menuItems?: readonly string[];
}

export interface NewBooking {
  customerId: string;
  providerId: string;
  itemId: string;
  bookingType: BookingType;
  date: string;
  time: string;
  guests: number;
  packageId?: string;
  price: number;
  status: BookingStatus;
  eventId?: string;
  details?: BookingDetails;
}

export interface Booking extends NewBooking {
  id: string;
}

export type BookingFilters = Partial<Pick<Booking, 'customerId' | 'providerId' | 'itemId' | 'eventId'>>;
