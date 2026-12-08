import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 43 — Manage Rentals. Owner: P2 — Ghaith. Task(s): GHA-08 in tasks/ghaith.md.
// TODO(P2 Ghaith): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-manage-rentals',
  imports: [PagePlaceholder],
  templateUrl: './company-manage-rentals.html',
  styleUrl: './company-manage-rentals.css',
})
export class CompanyManageRentals {
  protected readonly assignment: PageAssignment = {
    number: '43',
    title: 'Manage Rentals',
    owner: 'P2 — Ghaith',
    area: 'Rental Management',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/rentals',
    responsibilities: [
      'View rental requests for the company (filter by companyId).',
      'Approve or reject requests.',
      'Track duration, delivery and return — including early returns — and update equipment status.',
      'Coordinate stock changes with Ahmad\'s Inventory Management (page 44).',
    ],
    ownResources: 'rentals (Rental API — Ghaith)',
    sharedResources: 'products (Saif), users (Abdallah), companies (Amani)',
    relatedPages: 'Availability Calendar (Ghaith), Inventory Management (Ahmad)',
    tasks: 'GHA-08',
    taskFile: 'tasks/ghaith.md',
  };
}
