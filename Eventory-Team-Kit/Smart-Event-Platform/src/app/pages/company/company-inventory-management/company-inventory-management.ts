import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 44 — Inventory Management. Owner: P1 — Ahmad. Task(s): AHM-08 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-inventory-management',
  imports: [PagePlaceholder],
  templateUrl: './company-inventory-management.html',
  styleUrl: './company-inventory-management.css',
})
export class CompanyInventoryManagement {
  protected readonly assignment: PageAssignment = {
    number: '44',
    title: 'Inventory Management',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/inventory',
    responsibilities: [
      'Show available, sold and rented quantities for each of the company\'s products.',
      'Ensure approved orders and rentals never exceed available stock (coordinate with Ghaith).',
      'Use the quantity in Saif\'s products resource — do not keep a separate inventory copy.',
    ],
    ownResources: 'orders (Commerce API — Ahmad)',
    sharedResources: 'products (Saif), rentals (Ghaith)',
    relatedPages: 'Manage Products (Saif), Manage Rentals (Ghaith), Manage Orders (Ahmad)',
    tasks: 'AHM-08',
    taskFile: 'tasks/ahmad.md',
  };
}
