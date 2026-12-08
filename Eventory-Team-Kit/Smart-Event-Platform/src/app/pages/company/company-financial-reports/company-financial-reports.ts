import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 49 — Financial Reports. Owner: P6 — Amani. Task(s): AMA-09 in tasks/amani.md.
// TODO(P6 Amani): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-financial-reports',
  imports: [PagePlaceholder],
  templateUrl: './company-financial-reports.html',
  styleUrl: './company-financial-reports.css',
})
export class CompanyFinancialReports {
  protected readonly assignment: PageAssignment = {
    number: '49',
    title: 'Financial Reports',
    owner: 'P6 — Amani',
    area: 'Profiles & Companies',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/reports',
    responsibilities: [
      'Reports on sales, rental revenue, booking revenue and overall financial performance.',
      'Filter by period; each company or provider sees only its own data.',
      'Read the shared orders, rentals and bookings — no local copies.',
    ],
    ownResources: 'companies (Companies API — Amani)',
    sharedResources: 'orders (Ahmad), rentals (Ghaith), bookings (Abdallah), products (Saif), services, venues, catering (Lujain)',
    relatedPages: 'Dashboard Home (Amani)',
    tasks: 'AMA-09',
    taskFile: 'tasks/amani.md',
  };
}
