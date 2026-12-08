import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 27 — My Events. Owner: P3 — Abdallah. Task(s): ABD-14 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-events',
  imports: [PagePlaceholder],
  templateUrl: './my-events.html',
  styleUrl: './my-events.css',
})
export class MyEvents {
  protected readonly assignment: PageAssignment = {
    number: '27',
    title: 'My Events',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Event Planning (brief pages 26–29)',
    intendedUser: 'Customer (signed in)',
    route: '/events',
    responsibilities: [
      'List the events created by the signed-in customer.',
      'Edit, delete and track each event.',
      'Link to Event Details (page 28) and Create Event (page 26).',
    ],
    ownResources: 'events (Booking & Events API — Abdallah)',
    sharedResources: 'users (Abdallah)',
    relatedPages: 'Create Event (Abdallah), Event Details (Abdallah)',
    tasks: 'ABD-14',
    taskFile: 'tasks/abdallah.md',
  };
}
