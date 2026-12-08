import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 35 — Order Details. Owner: P1 — Ahmad. Task(s): AHM-07 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-order-details',
  imports: [PagePlaceholder],
  templateUrl: './order-details.html',
  styleUrl: './order-details.css',
})
export class OrderDetails {
  protected readonly assignment: PageAssignment = {
    number: '35',
    title: 'Order Details',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'E-Commerce (brief pages 30–35)',
    intendedUser: 'Customer (signed in)',
    route: '/account/orders/:id',
    responsibilities: [
      'Products, quantities, prices and selling company.',
      'Payment (mock summary) and delivery details.',
      'Current order status.',
    ],
    ownResources: 'orders (Commerce API — Ahmad)',
    sharedResources: 'products (Saif), companies (Amani)',
    relatedPages: 'My Orders (Ahmad), Manage Orders (Ahmad)',
    tasks: 'AHM-07',
    taskFile: 'tasks/ahmad.md',
  };
}
