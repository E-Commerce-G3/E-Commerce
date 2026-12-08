import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 33 — Order Confirmation. Owner: P1 — Ahmad. Task(s): AHM-05 in tasks/ahmad.md.
// TODO(P1 Ahmad): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-order-confirmation',
  imports: [PagePlaceholder],
  templateUrl: './order-confirmation.html',
  styleUrl: './order-confirmation.css',
})
export class OrderConfirmation {
  protected readonly assignment: PageAssignment = {
    number: '33',
    title: 'Order Confirmation',
    owner: 'P1 — Ahmad',
    area: 'Purchase, Cart & Inventory',
    briefSection: 'E-Commerce (brief pages 30–35)',
    intendedUser: 'Customer (signed in)',
    route: '/orders/confirmation/:id',
    responsibilities: [
      'Load the order by its MockAPI id from the route.',
      'Show a success message, the order number and purchase details.',
      'Link to My Orders (page 34).',
    ],
    ownResources: 'orders (Commerce API — Ahmad)',
    sharedResources: 'products (Saif), companies (Amani)',
    relatedPages: 'Payment (Ahmad), My Orders (Ahmad)',
    tasks: 'AHM-05',
    taskFile: 'tasks/ahmad.md',
  };
}
