import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 28 — Event Details. Owner: P3 — Abdallah. Task(s): ABD-15 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-event-details',
  imports: [PagePlaceholder],
  templateUrl: './event-details.html',
  styleUrl: './event-details.css',
})
export class EventDetails {
  protected readonly assignment: PageAssignment = {
    number: '28',
    title: 'Event Details',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Event Planning (brief pages 26–29)',
    intendedUser: 'Customer (signed in)',
    route: '/events/:id',
    responsibilities: [
      'Event information and venue.',
      'Rented equipment, purchased products, services and catering linked to the event.',
      'Budget tracking against linked orders, rentals and bookings (matched by eventId).',
      'Link to Event Requirements (page 29).',
    ],
    ownResources: 'events, bookings (Booking & Events API — Abdallah)',
    sharedResources: 'orders (Ahmad), rentals (Ghaith), products (Saif), services, venues, catering, packages (Lujain)',
    relatedPages: 'My Events (Abdallah), Event Requirements (Abdallah)',
    tasks: 'ABD-15',
    taskFile: 'tasks/abdallah.md',
  };
}
