import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 19 — My Bookings. Owner: P3 — Abdallah. Task(s): ABD-11 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-bookings',
  imports: [PagePlaceholder],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.css',
})
export class MyBookings {
  protected readonly assignment: PageAssignment = {
    number: '19',
    title: 'My Bookings',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Services Marketplace (brief pages 16–19)',
    intendedUser: 'Customer (signed in)',
    route: '/account/bookings',
    responsibilities: [
      'List the signed-in customer\'s service, venue and catering bookings.',
      'Show the current status of each booking.',
      'Show the details of each booking.',
    ],
    ownResources: 'bookings (Booking & Events API — Abdallah)',
    sharedResources: 'services, venues, catering, packages (Lujain), companies (Amani)',
    relatedPages: 'Service Booking, Venue Booking, Catering Booking (Abdallah)',
    tasks: 'ABD-11',
    taskFile: 'tasks/abdallah.md',
  };
}
