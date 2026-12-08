import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 46 — Manage Bookings. Owner: P3 — Abdallah. Task(s): ABD-12 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-manage-bookings',
  imports: [PagePlaceholder],
  templateUrl: './company-manage-bookings.html',
  styleUrl: './company-manage-bookings.css',
})
export class CompanyManageBookings {
  protected readonly assignment: PageAssignment = {
    number: '46',
    title: 'Manage Bookings',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/bookings',
    responsibilities: [
      'Review service, venue and catering booking requests for the provider (filter by providerId).',
      'Accept or reject requests.',
      'Update booking status using the agreed booking status values.',
    ],
    ownResources: 'bookings (Booking & Events API — Abdallah)',
    sharedResources: 'services, venues, catering, packages (Lujain), users (Abdallah)',
    relatedPages: 'Availability Calendar (Ghaith), Manage Services (Lujain)',
    tasks: 'ABD-12',
    taskFile: 'tasks/abdallah.md',
  };
}
