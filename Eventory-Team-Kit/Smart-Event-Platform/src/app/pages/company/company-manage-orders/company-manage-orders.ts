import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 48 — Manage Orders. Owner: P1 — Ahmad. Task(s): AHM-09 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-company-manage-orders',
  imports: [PagePlaceholder],
  templateUrl: './company-manage-orders.html',
  styleUrl: './company-manage-orders.css',
})
export class CompanyManageOrders {
  protected readonly assignment: PageAssignment = {
    number: '48',
    title: 'Manage Orders',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'Company / Seller Dashboard (brief pages 41–50)',
    intendedUser: 'Company / Service provider',
    route: '/company/orders',
    responsibilities: [
      'Track the company\'s sales orders.',
      'Update order and delivery status using the agreed order status values.',
      'Show order details: products, quantities, customer and delivery address.',
    ],
    ownResources: 'orders (Commerce API — Ahmad)',
    sharedResources: 'products (Saif), users (Abdallah), companies (Amani)',
    relatedPages: 'Inventory Management (Ahmad), Order Details (Ahmad)',
    tasks: 'AHM-09',
    taskFile: 'tasks/ahmad.md',
  };
}
