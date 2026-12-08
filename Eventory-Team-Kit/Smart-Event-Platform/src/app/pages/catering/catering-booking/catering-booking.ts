import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 25 — Catering Booking. Owner: P3 — Abdallah. Task(s): ABD-10 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-catering-booking',
  imports: [PagePlaceholder],
  templateUrl: './catering-booking.html',
  styleUrl: './catering-booking.css',
})
export class CateringBooking {
  protected readonly assignment: PageAssignment = {
    number: '25',
    title: 'Catering Booking',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Catering (brief pages 23–25)',
    intendedUser: 'Customer (signed in)',
    route: '/catering/:id/book',
    responsibilities: [
      'Select menu, number of guests, date, delivery location and special requirements.',
      'Validate the minimum order and guest count; calculate the total cost from the price per person.',
      'Submit the catering booking request to bookings with the agreed initial status.',
      'Optionally link the booking to one of the customer\'s events (eventId).',
    ],
    ownResources: 'bookings (Booking & Events API — Abdallah)',
    sharedResources: 'catering, packages (Lujain), companies (Amani), users (Abdallah)',
    relatedPages: 'Catering Details (Lujain), My Bookings (Abdallah), Manage Bookings (Abdallah)',
    tasks: 'ABD-10',
    taskFile: 'tasks/abdallah.md',
  };
}
