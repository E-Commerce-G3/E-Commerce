import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 26 — Create Event. Owner: P3 — Abdallah. Task(s): ABD-13 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-create-event',
  imports: [PagePlaceholder],
  templateUrl: './create-event.html',
  styleUrl: './create-event.css',
})
export class CreateEvent {
  protected readonly assignment: PageAssignment = {
    number: '26',
    title: 'Create Event',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Event Planning (brief pages 26–29)',
    intendedUser: 'Customer (signed in)',
    route: '/events/create',
    responsibilities: [
      'Form with event name, type, date, location, number of attendees, budget, description and an optional venue photo.',
      'Validate the date, attendee count and budget.',
      'Save the event to events (customerId = Firebase uid).',
      'Editing an existing event can reuse this form later inside your own pages; no extra route is needed now.',
    ],
    ownResources: 'events (Booking & Events API — Abdallah)',
    sharedResources: 'users (Abdallah)',
    relatedPages: 'My Events (Abdallah), Event Details (Abdallah)',
    tasks: 'ABD-13',
    taskFile: 'tasks/abdallah.md',
  };
}
