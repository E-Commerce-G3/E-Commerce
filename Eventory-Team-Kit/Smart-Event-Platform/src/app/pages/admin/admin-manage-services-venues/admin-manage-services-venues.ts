import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 55 — Manage Services & Venues. Owner: P7 — Ruaa. Task(s): RUA-07 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-services-venues',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-services-venues.html',
  styleUrl: './admin-manage-services-venues.css',
})
export class AdminManageServicesVenues {
  protected readonly assignment: PageAssignment = {
    number: '55',
    title: 'Manage Services & Venues',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/services-venues',
    responsibilities: [
      'Manage listed services, venues and relevant provider offerings (including catering).',
      'Use Lujain\'s resources directly — no copies.',
    ],
    ownResources: 'categories (Administration API — Ruaa)',
    sharedResources: 'services, venues, catering (Lujain), companies (Amani)',
    relatedPages: 'Manage Services (Lujain), Manage Categories (Ruaa)',
    tasks: 'RUA-07',
    taskFile: 'tasks/ruaa.md',
  };
}
