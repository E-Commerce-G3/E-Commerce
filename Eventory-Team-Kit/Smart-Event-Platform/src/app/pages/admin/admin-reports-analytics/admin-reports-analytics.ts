import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 59 — Reports & Analytics. Owner: P7 — Ruaa. Task(s): RUA-10 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-reports-analytics',
  imports: [PagePlaceholder],
  templateUrl: './admin-reports-analytics.html',
  styleUrl: './admin-reports-analytics.css',
})
export class AdminReportsAnalytics {
  protected readonly assignment: PageAssignment = {
    number: '59',
    title: 'Reports & Analytics',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/reports',
    responsibilities: [
      'Platform reports on sales, rentals, bookings, companies, service providers and customers.',
      'Brief note: reports should cover everything on the website (company, service provider and admin data).',
    ],
    ownResources: 'categories, contactMessages (Administration API — Ruaa)',
    sharedResources: 'users (Abdallah), companies (Amani), products (Saif), services, venues, catering (Lujain), orders (Ahmad), rentals (Ghaith), bookings (Abdallah)',
    relatedPages: 'Admin Dashboard Home (Ruaa), Financial Reports (Amani)',
    tasks: 'RUA-10',
    taskFile: 'tasks/ruaa.md',
  };
}
