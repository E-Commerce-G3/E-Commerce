import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 18 — Service Booking. Owner: P3 — Abdallah. Task(s): ABD-08 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-service-booking',
  imports: [PagePlaceholder],
  templateUrl: './service-booking.html',
  styleUrl: './service-booking.css',
})
export class ServiceBooking {
  protected readonly assignment: PageAssignment = {
    number: '18',
    title: 'Service Booking',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Services Marketplace (brief pages 16–19)',
    intendedUser: 'Customer (signed in)',
    route: '/services/:id/book',
    responsibilities: [
      'Select event type, date, location, number of guests, package and notes.',
      'Validate the date, guest count and provider availability before submitting.',
      'Submit the request to bookings with the agreed initial status; providerId is the provider\'s companies id.',
      'Optionally link the booking to one of the customer\'s events (eventId).',
    ],
    ownResources: 'bookings (Booking & Events API — Abdallah)',
    sharedResources: 'services, packages (Lujain), companies (Amani), users (Abdallah)',
    relatedPages: 'Service Details (Lujain), My Bookings (Abdallah), Manage Bookings (Abdallah)',
    tasks: 'ABD-08',
    taskFile: 'tasks/abdallah.md',
  };
}
