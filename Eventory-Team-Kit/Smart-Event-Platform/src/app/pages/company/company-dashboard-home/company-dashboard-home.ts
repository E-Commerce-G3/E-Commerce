import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 41 — Dashboard Home (Company). Owner: P6 — Amani. Task(s): AMA-08 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-dashboard-home',
  imports: [PagePlaceholder],
  templateUrl: './company-dashboard-home.html',
  styleUrl: './company-dashboard-home.css',
})
export class CompanyDashboardHome {
  protected readonly assignment: PageAssignment = {
    number: '41',
    title: 'Dashboard Home (Company)',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/dashboard',
    responsibilities: [
      'Total sales, rental revenue, product count and currently rented items.',
      'Orders and bookings, top-requested products and revenue by period.',
      'Calculate everything from the shared resources filtered by the company\'s companyId / providerId.',
      'Use the dense dashboard layout (32–40px section padding, compact cards).',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'orders (Ahmad), rentals (Ghaith), bookings (Abdallah), products (Saif), services, venues, catering (Lujain)',
    relatedPages: 'Financial Reports (Amani), Company Profile Management (Amani)',
    tasks: 'AMA-08',
    taskFile: 'tasks/amani.md',
  };
}
