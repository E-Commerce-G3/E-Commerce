import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 22 — Venue Booking. Owner: P3 — Abdallah. Task(s): ABD-09 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-venue-booking',
  imports: [PagePlaceholder],
  templateUrl: './venue-booking.html',
  styleUrl: './venue-booking.css',
})
export class VenueBooking {
  protected readonly assignment: PageAssignment = {
    number: '22',
    title: 'Venue Booking',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Venues Marketplace (brief pages 20–22)',
    intendedUser: 'Customer (signed in)',
    route: '/venues/:id/book',
    responsibilities: [
      'Select date, time and number of attendees; enter requirements.',
      'Validate the attendee count against venue capacity and the date against availability.',
      'Submit the venue booking request to bookings with the agreed initial status.',
      'Optionally link the booking to one of the customer\'s events (eventId).',
    ],
    ownResources: 'bookings (Booking & Events API — Abdallah)',
    sharedResources: 'venues (Lujain), companies (Amani), users (Abdallah)',
    relatedPages: 'Venue Details (Lujain), My Bookings (Abdallah), Manage Bookings (Abdallah)',
    tasks: 'ABD-09',
    taskFile: 'tasks/abdallah.md',
  };
}
