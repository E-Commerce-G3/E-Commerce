import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 58 — Manage Bookings. Owner: P7 — Ruaa. Task(s): RUA-09 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-bookings',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-bookings.html',
  styleUrl: './admin-manage-bookings.css',
})
export class AdminManageBookings {
  protected readonly assignment: PageAssignment = {
    number: '58',
    title: 'Manage Bookings',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/bookings',
    responsibilities: [
      'Monitor venue, catering and service booking requests (Abdallah\'s bookings) platform-wide.',
    ],
    ownResources: 'None of your own — reads bookings',
    sharedResources: 'bookings (Abdallah), services, venues, catering (Lujain), companies (Amani)',
    relatedPages: 'Manage Bookings — Company (Abdallah)',
    tasks: 'RUA-09',
    taskFile: 'tasks/ruaa.md',
  };
}
