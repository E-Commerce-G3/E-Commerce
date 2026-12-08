import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 51 — Admin Dashboard Home. Owner: P7 — Ruaa. Task(s): RUA-03 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-dashboard-home',
  imports: [PagePlaceholder],
  templateUrl: './admin-dashboard-home.html',
  styleUrl: './admin-dashboard-home.css',
})
export class AdminDashboardHome {
  protected readonly assignment: PageAssignment = {
    number: '51',
    title: 'Admin Dashboard Home',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/dashboard',
    responsibilities: [
      'Platform-wide statistics: users, companies, products, services, orders, rentals, bookings and sales.',
      'Read from the shared resources; never copy their data.',
      'Use the dense dashboard layout.',
    ],
    ownResources: 'categories, contactMessages (Administration API — Ruaa)',
    sharedResources: 'users (Abdallah), companies (Amani), products (Saif), services, venues, catering (Lujain), orders (Ahmad), rentals (Ghaith), bookings (Abdallah)',
    relatedPages: 'Reports & Analytics (Ruaa)',
    tasks: 'RUA-03',
    taskFile: 'tasks/ruaa.md',
  };
}
