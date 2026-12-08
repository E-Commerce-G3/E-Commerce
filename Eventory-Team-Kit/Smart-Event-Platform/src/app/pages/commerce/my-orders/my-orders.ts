import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 34 — My Orders. Owner: P1 — Ahmad. Task(s): AHM-06 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-my-orders',
  imports: [PagePlaceholder],
  templateUrl: './my-orders.html',
  styleUrl: './my-orders.css',
})
export class MyOrders {
  protected readonly assignment: PageAssignment = {
    number: '34',
    title: 'My Orders',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'E-Commerce (brief pages 30–35)',
    intendedUser: 'Customer (signed in)',
    route: '/account/orders',
    responsibilities: [
      'List the signed-in customer\'s purchase orders (customerId = Firebase uid).',
      'Show each order\'s status using the agreed order status values.',
      'Link each order to Order Details (page 35).',
    ],
    ownResources: 'orders (Commerce API — Ahmad)',
    sharedResources: 'users (Abdallah)',
    relatedPages: 'Order Details (Ahmad), My Profile (Amani)',
    tasks: 'AHM-06',
    taskFile: 'tasks/ahmad.md',
  };
}
