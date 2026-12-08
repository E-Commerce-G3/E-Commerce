import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 29 — Event Requirements. Owner: P3 — Abdallah. Task(s): ABD-16 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-event-requirements',
  imports: [PagePlaceholder],
  templateUrl: './event-requirements.html',
  styleUrl: './event-requirements.css',
})
export class EventRequirements {
  protected readonly assignment: PageAssignment = {
    number: '29',
    title: 'Event Requirements',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Event Planning (brief pages 26–29)',
    intendedUser: 'Customer (signed in)',
    route: '/events/:id/requirements',
    responsibilities: [
      'Create a checklist of needs (chairs, tables, screen, sound, stage, catering, ...).',
      'Search for matching products and services and link them to the event.',
      'Store the checklist in events.requirements (its nested shape is a team decision).',
    ],
    ownResources: 'events (Booking & Events API — Abdallah)',
    sharedResources: 'products (Saif), services, venues, catering, packages (Lujain)',
    relatedPages: 'Event Details (Abdallah), Advanced Search (Saif)',
    tasks: 'ABD-16',
    taskFile: 'tasks/abdallah.md',
  };
}
